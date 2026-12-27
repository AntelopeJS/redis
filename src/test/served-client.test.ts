import assert from "node:assert";
import * as net from "node:net";

import { GetClient } from "@antelopejs/interface-redis";

import { construct, start, stop } from "../index";

const TEST_HOST = "127.0.0.1";
const UNREACHABLE_URL = `redis://${TEST_HOST}:26392`;
const RESP3_PORT = 26393;
const STOP_DEADLINE_MS = 10_000;

const RESP3_REPLIES = new Map([
  ["hello", "%1\r\n+proto\r\n:3\r\n"],
  ["info", "$11\r\nloading:0\r\n\r\n"],
  ["zscore", ",1.5\r\n"],
]);

function resp3Reply(request: Buffer): string {
  const lines = request.toString().split("\r\n");
  let replies = "";
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].startsWith("*")) {
      replies += RESP3_REPLIES.get(lines[i + 2].toLowerCase()) ?? "+OK\r\n";
    }
  }
  return replies;
}

describe("The served client", () => {
  afterEach(async () => {
    await stop();
    construct({ useMock: true });
    await start();
  });

  it("is closed by stop while commands wait for an unreachable server", async () => {
    await stop();
    construct({ url: UNREACHABLE_URL });
    await start();
    const client = await GetClient();
    const queued = assert.rejects(client.get("key"));

    let deadline: NodeJS.Timeout | undefined;
    const settled = await Promise.race([
      stop().then(() => true),
      new Promise<boolean>((resolve) => {
        deadline = setTimeout(() => resolve(false), STOP_DEADLINE_MS);
      }),
    ]);
    clearTimeout(deadline);
    if (!settled) {
      client.disconnect();
    }

    assert.strictEqual(settled, true);
    assert.strictEqual(client.status, "end");
    await queued;
  });

  it("keeps RESP2 reply shapes when the url asks for resp3", async () => {
    await stop();
    const server = net.createServer((socket) => {
      socket.on("data", (request) => {
        socket.write(resp3Reply(request));
        if (request.includes("quit")) {
          socket.end();
        }
      });
    });
    await new Promise<void>((resolve) =>
      server.listen(RESP3_PORT, TEST_HOST, resolve),
    );

    try {
      construct({
        url: `redis://${TEST_HOST}:${RESP3_PORT}?replyMapping=resp3`,
        lazyConnect: true,
      });
      await start();
      const client = await GetClient();

      assert.strictEqual(await client.zscore("key", "member"), "1.5");
    } finally {
      await stop();
      server.close();
    }
  });
});
