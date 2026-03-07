/**
 * Policy Information Point: external attribute resolution.
 * Extensible via registered resolvers.
 */

import { Injectable } from '@nestjs/common';
import type { AccessRequest } from '../interfaces/request.interface';

export interface IAttributeResolver {
  name: string;
  resolve(key: string, request: AccessRequest): Promise<any>;
}

/**
 * PIP service: resolves attributes by trying registered resolvers in order.
 */
@Injectable()
export class PipService {
  private readonly resolvers: IAttributeResolver[] = [];

  /**
   * Registers a resolver. Resolvers are tried in registration order.
   */
  register(resolver: IAttributeResolver): void {
    this.resolvers.push(resolver);
  }

  /**
   * Resolves an attribute key for the given request.
   * Returns the first non-undefined value from resolvers, or undefined.
   */
  async resolve(key: string, request: AccessRequest): Promise<any> {
    for (const r of this.resolvers) {
      try {
        const value = await r.resolve(key, request);
        if (value !== undefined) return value;
      } catch {
        // skip failed resolver
      }
    }
    return undefined;
  }
}
