/**
 * Redis adapter configuration.
 */

import type { Redis } from 'ioredis';

export interface RedisAdapterConfig {
  /** Host. Default: 'localhost' */
  host?: string;
  /** Port. Default: 6379 */
  port?: number;
  password?: string;
  /** DB index. Default: 0 */
  db?: number;
  /** Full URL (overrides host/port). Format: redis://... */
  url?: string;
  /** Key prefix. Default: 'jacpol:' */
  keyPrefix?: string;
  /** TTL in seconds. Default: undefined (no expire) */
  ttl?: number;
  /** Inject existing Redis client; other connection options are ignored when set */
  client?: Redis;
}
