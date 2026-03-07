/**
 * Policy storage adapter contract for JACPoL PRP.
 */

import type { Policy, PolicySet } from './policy.interface';

export interface IPolicyAdapter {
  getPolicySet(id: string): Promise<PolicySet | null>;
  getPolicy(id: string): Promise<Policy | null>;
  getAllPolicySets(): Promise<PolicySet[]>;
  getPoliciesByIds(ids: string[]): Promise<Policy[]>;
  savePolicySet(policySet: PolicySet): Promise<void>;
  savePolicy(policy: Policy): Promise<void>;
  upsertPolicySet(policySet: PolicySet): Promise<void>;
  upsertPolicy(policy: Policy): Promise<void>;
  deletePolicySet(id: string): Promise<void>;
  deletePolicy(id: string): Promise<void>;
  healthCheck(): Promise<boolean>;
}

export const JACPOL_ADAPTER = Symbol('JACPOL_ADAPTER');
export const JACPOL_OPTIONS = Symbol('JACPOL_OPTIONS');
