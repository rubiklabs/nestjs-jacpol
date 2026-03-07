/**
 * Policy Decision Point: evaluates access requests against policy sets.
 * Uses PRP for retrieval (with cache) and PolicyEvaluator for evaluation.
 */

import { Injectable } from '@nestjs/common';
import type { AccessRequest } from '../interfaces/request.interface';
import type { AccessDecision, Decision } from '../interfaces/request.interface';
import { PolicyEvaluator } from '../engine/evaluator';
import type { PrpService } from './prp.service';

export interface PdpServiceOptions {
  defaultDecision?: Decision;
}

/**
 * PDP service: loads all policy sets, finds applicable one, returns decision.
 * Fail-safe: on error logs and returns deny.
 */
@Injectable()
export class PdpService {
  constructor(
    private readonly prp: PrpService,
    private readonly evaluator: PolicyEvaluator,
    private readonly options: PdpServiceOptions = {},
  ) {}

  private get defaultDecision(): Decision {
    return this.options.defaultDecision ?? 'deny';
  }

  /**
   * Evaluates the request against all policy sets and returns the first applicable decision.
   * If none apply, returns default decision (deny).
   */
  async evaluate(request: AccessRequest): Promise<AccessDecision> {
    try {
      const policySets = await this.prp.getAllPolicySets();
      for (const ps of policySets) {
        const decision = this.evaluator.evaluatePolicySet(ps, request);
        if (decision.decision !== 'notApplicable') return decision;
      }
      return { decision: this.defaultDecision };
    } catch (err) {
      return { decision: this.defaultDecision, reason: 'PDP evaluation failed' };
    }
  }

  /**
   * Returns all decisions from each policy set (for debugging).
   */
  async evaluateAll(request: AccessRequest): Promise<AccessDecision[]> {
    const policySets = await this.prp.getAllPolicySets();
    return policySets.map((ps) => this.evaluator.evaluatePolicySet(ps, request));
  }
}
