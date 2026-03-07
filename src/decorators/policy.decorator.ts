/**
 * Decorator to attach policy metadata to a route (action + optional resource).
 */

import { SetMetadata } from '@nestjs/common';
import { JACPOL_POLICY_META } from '../jacpol.constants';

export interface PolicyMeta {
  action: string;
  resource?: Record<string, any>;
  environment?: Record<string, any>;
}

/**
 * Sets the required policy for the handler: action and optional resource (and environment).
 * Used by JacpolGuard to build the access request.
 */
export const RequirePolicy = (
  action: string,
  resource?: Record<string, any>,
  environment?: Record<string, any>,
) =>
  SetMetadata(JACPOL_POLICY_META, {
    action,
    resource,
    environment,
  } as PolicyMeta);
