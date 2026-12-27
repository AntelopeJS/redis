import assert from "node:assert";

import { GetClient } from "@antelopejs/interface-redis";

import { construct, start, stop } from "../index";

const TEST_HOST = "127.0.0.1";
const UNREACHABLE_URL = `redis://${TEST_HOST}:26392`;
const STOP_DEADLINE_MS = 10_000;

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
});
