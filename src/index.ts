import Redis, { type RedisOptions } from "ioredis";
import { Logging } from "@antelopejs/interface-core/logging";
import { internal } from "@antelopejs/interface-redis";

const Logger = new Logging.Channel("redis");
const QUIT_TIMEOUT_MS = 5000;
const URL_REPLY_MAPPING = /([?&])replyMapping=[^&]*/g;

export interface RedisConfig extends Omit<RedisOptions, "replyMapping"> {
  url?: string;
  useMock?: boolean;
}

let redisConfig: RedisConfig;
export function construct(config: RedisConfig): void {
  redisConfig = config;
}

export function destroy(): void {}

let startedClient: Redis | undefined;

export async function start(): Promise<void> {
  const client = await createRedisClient(redisConfig);
  client.on("error", (error: Error) => Logger.Warn(error));
  if (redisConfig.useMock || redisConfig.lazyConnect) {
    try {
      await client.connect();
    } catch (error) {
      client.disconnect();
      throw error;
    }
  }
  startedClient = client;
  internal.SetClient(client);
}

export async function stop(): Promise<void> {
  const client = startedClient;
  if (!client) {
    return;
  }
  startedClient = undefined;
  void internal.UnsetClient();
  await closeClient(client);
}

async function closeClient(client: Redis): Promise<void> {
  const disconnect = (): void => client.disconnect();
  const deadline = setTimeout(disconnect, QUIT_TIMEOUT_MS);
  await client.quit().catch(disconnect);
  clearTimeout(deadline);
}

async function createRedisClient(config: RedisConfig): Promise<Redis> {
  if (config.useMock) {
    const { default: RedisMock } = await import("ioredis-mock");
    return new RedisMock({ lazyConnect: true });
  }
  const { url, useMock: _, ...rest } = config;
  const options = { ...rest, replyMapping: "legacy" } satisfies RedisOptions;
  return url
    ? new Redis(url.replace(URL_REPLY_MAPPING, "$1"), options)
    : new Redis(options);
}
