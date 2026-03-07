/**
 * File-based policy adapter. Each PolicySet is stored as {id}.json under basePath.
 * Simple implementation without file locking.
 */

import * as fs from 'fs';
import * as path from 'path';
import type { IPolicyAdapter } from '../interfaces/adapter.interface';
import type { Policy, PolicySet } from '../interfaces/policy.interface';

export interface FileAdapterOptions {
  basePath: string;
}

export class FileAdapter implements IPolicyAdapter {
  private readonly basePath: string;

  constructor(basePath: string);
  constructor(options: FileAdapterOptions);
  constructor(basePathOrOptions: string | FileAdapterOptions) {
    this.basePath =
      typeof basePathOrOptions === 'string'
        ? basePathOrOptions
        : basePathOrOptions.basePath;
  }

  private policySetPath(id: string): string {
    return path.join(this.basePath, `${id}.json`);
  }

  private ensureDir(): void {
    if (!fs.existsSync(this.basePath)) {
      fs.mkdirSync(this.basePath, { recursive: true });
    }
  }

  /** @inheritdoc */
  async getPolicySet(id: string): Promise<PolicySet | null> {
    const filePath = this.policySetPath(id);
    if (!fs.existsSync(filePath)) return null;
    try {
      const raw = fs.readFileSync(filePath, 'utf-8');
      const data = JSON.parse(raw) as PolicySet;
      return data;
    } catch {
      return null;
    }
  }

  /** @inheritdoc */
  async getPolicy(id: string): Promise<Policy | null> {
    const sets = await this.getAllPolicySets();
    for (const ps of sets) {
      const found = ps.policies?.find((p) => p.id === id);
      if (found) return found;
    }
    return null;
  }

  /** @inheritdoc */
  async getAllPolicySets(): Promise<PolicySet[]> {
    this.ensureDir();
    const files = fs.readdirSync(this.basePath).filter((f) => f.endsWith('.json'));
    const result: PolicySet[] = [];
    for (const f of files) {
      const id = path.basename(f, '.json');
      const ps = await this.getPolicySet(id);
      if (ps) result.push(ps);
    }
    return result;
  }

  /** @inheritdoc */
  async getPoliciesByIds(ids: string[]): Promise<Policy[]> {
    const sets = await this.getAllPolicySets();
    const byId = new Map<string, Policy>();
    for (const ps of sets) {
      for (const p of ps.policies ?? []) {
        if (ids.includes(p.id)) byId.set(p.id, p);
      }
    }
    return ids.map((id) => byId.get(id)).filter((p): p is Policy => p != null);
  }

  /** @inheritdoc */
  async savePolicySet(policySet: PolicySet): Promise<void> {
    this.ensureDir();
    const filePath = this.policySetPath(policySet.id);
    fs.writeFileSync(filePath, JSON.stringify(policySet, null, 2), 'utf-8');
  }

  /** @inheritdoc */
  async savePolicy(policy: Policy): Promise<void> {
    const sets = await this.getAllPolicySets();
    for (const ps of sets) {
      const idx = ps.policies?.findIndex((p) => p.id === policy.id);
      if (idx != null && idx >= 0) {
        const updated = { ...ps, policies: [...(ps.policies ?? [])] };
        updated.policies![idx] = policy;
        await this.savePolicySet(updated);
        return;
      }
    }
    throw new Error(`Policy ${policy.id} not found in any PolicySet`);
  }

  /** @inheritdoc */
  async upsertPolicySet(policySet: PolicySet): Promise<void> {
    await this.savePolicySet(policySet);
  }

  /** @inheritdoc */
  async upsertPolicy(policy: Policy): Promise<void> {
    const sets = await this.getAllPolicySets();
    for (const ps of sets) {
      const idx = ps.policies?.findIndex((p) => p.id === policy.id);
      if (idx != null && idx >= 0) {
        const updated = { ...ps, policies: [...(ps.policies ?? [])] };
        updated.policies![idx] = policy;
        await this.savePolicySet(updated);
        return;
      }
    }
  }

  /** @inheritdoc */
  async deletePolicySet(id: string): Promise<void> {
    const filePath = this.policySetPath(id);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }

  /** @inheritdoc */
  async deletePolicy(id: string): Promise<void> {
    const sets = await this.getAllPolicySets();
    for (const ps of sets) {
      const filtered = ps.policies?.filter((p) => p.id !== id);
      if (filtered && filtered.length !== (ps.policies?.length ?? 0)) {
        await this.savePolicySet({ ...ps, policies: filtered });
        return;
      }
    }
  }

  /** @inheritdoc */
  async healthCheck(): Promise<boolean> {
    try {
      this.ensureDir();
      return fs.existsSync(this.basePath);
    } catch {
      return false;
    }
  }
}
