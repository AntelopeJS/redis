import Redis, { type RedisOptions } from "ioredis";
import { Logging } from "@antelopejs/interface-core/logging";
import { internal } from "@antelopejs/interface-redis";

const Logger = new Logging.Channel("redis");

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
  await client.quit();
  void internal.UnsetClient();
}

async function createRedisClient(config: RedisConfig): Promise<Redis> {
  if (config.useMock) {
    const { default: RedisMock } = await import("ioredis-mock");
    return new RedisMock({ lazyConnect: true });
  }
  const { url, useMock: _, ...rest } = config;
  const options = { ...rest, replyMapping: "legacy" } satisfies RedisOptions;
  return url ? new Redis(url, options) : new Redis(options);
}
