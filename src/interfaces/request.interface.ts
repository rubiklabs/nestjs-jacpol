/**
 * Access request and decision types for JACPoL PDP.
 */

import type { Decision, Obligation } from './policy.interface';
export type { Decision, Obligation };

export interface AccessRequest {
  subject: Record<string, any>;
  resource: Record<string, any>;
  action: string;
  environment?: Record<string, any>;
}

export interface AccessDecision {
  decision: Decision;
  obligations?: Obligation;
  policySetId?: string;
  policyId?: string;
  ruleId?: string;
  reason?: string;
  /** Used by highestPriority combining algorithm. */
  priority?: number;
}
