/**
 * NestJS module for JACPoL access control.
 * Default adapter: Redis. Built-in: memory, file. Custom/plugin via adapter instance.
 */

import { DynamicModule, Module } from '@nestjs/common';
import { JACPOL_ADAPTER, JACPOL_OPTIONS } from './interfaces/adapter.interface';
import type { IPolicyAdapter } from './interfaces/adapter.interface';
import type { Decision } from './interfaces/request.interface';
import { MemoryAdapter } from './adapters/memory.adapter';
import { FileAdapter } from './adapters/file.adapter';
import { RedisAdapter } from './adapters/redis/redis.adapter';
import type { RedisAdapterConfig } from './adapters/redis/redis.config';
import { PolicyEvaluator } from './engine/evaluator';
import { PrpService } from './core/prp.service';
import { PdpService } from './core/pdp.service';
import { PipService } from './core/pip.service';
import { JacpolGuard } from './guards/jacpol.guard';

export type BuiltinAdapter = 'memory' | 'file' | 'redis';

export interface JacpolModuleOptions {
  adapter?: BuiltinAdapter | IPolicyAdapter;
  redis?: RedisAdapterConfig;
  file?: { basePath: string };
  cache?: { enabled?: boolean; ttl?: number };
  defaultDecision?: Decision;
  debug?: boolean;
}

function resolveAdapter(options: JacpolModuleOptions): IPolicyAdapter {
  const adapter = options.adapter;
  if (adapter && typeof adapter === 'object' && 'getPolicySet' in adapter) {
    return adapter as IPolicyAdapter;
  }
  if (adapter === 'memory') {
    return new MemoryAdapter();
  }
  if (adapter === 'file') {
    const basePath = options.file?.basePath;
    if (!basePath) throw new Error('JacpolModule: file adapter requires file.basePath');
    return new FileAdapter(basePath);
  }
  if (adapter === 'redis' || adapter === undefined) {
    return new RedisAdapter(options.redis ?? {});
  }
  throw new Error(`JacpolModule: unknown adapter "${adapter}"`);
}

@Module({})
export class JacpolModule {
  static forRoot(options: JacpolModuleOptions): DynamicModule {
    const adapter = resolveAdapter(options);
    const cacheEnabled = options.cache?.enabled !== false;
    const cacheTtlMs = options.cache?.ttl ?? 30_000;

    return {
      module: JacpolModule,
      global: true,
      providers: [
        { provide: JACPOL_OPTIONS, useValue: options },
        { provide: JACPOL_ADAPTER, useValue: adapter },
        PolicyEvaluator,
        {
          provide: PrpService,
          useFactory: (a: IPolicyAdapter) =>
            new PrpService(a, cacheEnabled ? { ttlMs: cacheTtlMs } : { ttlMs: 0 }),
          inject: [JACPOL_ADAPTER],
        },
        {
          provide: PdpService,
          useFactory: (prp: PrpService, evaluator: PolicyEvaluator) =>
            new PdpService(prp, evaluator, {
              defaultDecision: options.defaultDecision ?? 'deny',
            }),
          inject: [PrpService, PolicyEvaluator],
        },
        PipService,
        JacpolGuard,
      ],
      exports: [JACPOL_ADAPTER, PrpService, PdpService, PipService, JacpolGuard, PolicyEvaluator],
    };
  }

  static forRootAsync(options: {
    imports?: any[];
    useFactory: (...args: any[]) => JacpolModuleOptions | Promise<JacpolModuleOptions>;
    inject?: any[];
  }): DynamicModule {
    return {
      module: JacpolModule,
      global: true,
      imports: options.imports ?? [],
      providers: [
        {
          provide: JACPOL_OPTIONS,
          useFactory: options.useFactory,
          inject: options.inject ?? [],
        },
        {
          provide: JACPOL_ADAPTER,
          useFactory: (opts: JacpolModuleOptions) => resolveAdapter(opts),
          inject: [JACPOL_OPTIONS],
        },
        PolicyEvaluator,
        {
          provide: PrpService,
          useFactory: (a: IPolicyAdapter, opts: JacpolModuleOptions) => {
            const cacheEnabled = opts.cache?.enabled !== false;
            const cacheTtlMs = opts.cache?.ttl ?? 30_000;
            return new PrpService(a, cacheEnabled ? { ttlMs: cacheTtlMs } : { ttlMs: 0 });
          },
          inject: [JACPOL_ADAPTER, JACPOL_OPTIONS],
        },
        {
          provide: PdpService,
          useFactory: (prp: PrpService, evaluator: PolicyEvaluator, opts: JacpolModuleOptions) =>
            new PdpService(prp, evaluator, {
              defaultDecision: opts.defaultDecision ?? 'deny',
            }),
          inject: [PrpService, PolicyEvaluator, JACPOL_OPTIONS],
        },
        PipService,
        JacpolGuard,
      ],
      exports: [JACPOL_ADAPTER, PrpService, PdpService, PipService, JacpolGuard, PolicyEvaluator],
    };
  }
}
