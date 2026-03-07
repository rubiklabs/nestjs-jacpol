/**
 * In-memory policy adapter for development and testing.
 * Uses Map for PolicySet and Policy storage.
 */

import type { IPolicyAdapter } from '../interfaces/adapter.interface';
import type { Policy, PolicySet } from '../interfaces/policy.interface';

export class MemoryAdapter implements IPolicyAdapter {
  private readonly policySets = new Map<string, PolicySet>();
  private readonly policies = new Map<string, Policy>();

  /** @inheritdoc */
  async getPolicySet(id: string): Promise<PolicySet | null> {
    return this.policySets.get(id) ?? null;
  }

  /** @inheritdoc */
  async getPolicy(id: string): Promise<Policy | null> {
    return this.policies.get(id) ?? null;
  }

  /** @inheritdoc */
  async getAllPolicySets(): Promise<PolicySet[]> {
    return Array.from(this.policySets.values());
  }

  /** @inheritdoc */
  async getPoliciesByIds(ids: string[]): Promise<Policy[]> {
    return ids
      .map((id) => this.policies.get(id))
      .filter((p): p is Policy => p != null);
  }

  /** @inheritdoc */
  async savePolicySet(policySet: PolicySet): Promise<void> {
    this.policySets.set(policySet.id, { ...policySet });
    for (const p of policySet.policies ?? []) {
      this.policies.set(p.id, { ...p });
    }
  }

  /** @inheritdoc */
  async savePolicy(policy: Policy): Promise<void> {
    this.policies.set(policy.id, { ...policy });
  }

  /** @inheritdoc */
  async upsertPolicySet(policySet: PolicySet): Promise<void> {
    await this.savePolicySet(policySet);
  }

  /** @inheritdoc */
  async upsertPolicy(policy: Policy): Promise<void> {
    await this.savePolicy(policy);
  }

  /** @inheritdoc */
  async deletePolicySet(id: string): Promise<void> {
    const ps = this.policySets.get(id);
    if (ps?.policies) {
      for (const p of ps.policies) {
        this.policies.delete(p.id);
      }
    }
    this.policySets.delete(id);
  }

  /** @inheritdoc */
  async deletePolicy(id: string): Promise<void> {
    this.policies.delete(id);
  }

  /** @inheritdoc */
  async healthCheck(): Promise<boolean> {
    return true;
  }
}
