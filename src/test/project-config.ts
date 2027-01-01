import type { RedisConfig } from "../index";

/**
 * The config the test project loads this module with: the Redis at
 * `REDIS_URL` when that variable is set, else the in-memory `ioredis-mock`.
 * Suites that reconfigure the module restore it with this config.
 */
export const projectConfig: RedisConfig = process.env.REDIS_URL
  ? { url: process.env.REDIS_URL }
  : { useMock: true };
