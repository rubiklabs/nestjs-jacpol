/**
 * JACPoL combining algorithms for policy/rule decisions.
 */

import type { AccessDecision, Decision } from '../interfaces/request.interface';
import type { Algorithm } from '../interfaces/policy.interface';

const NA: Decision = 'notApplicable';

/**
 * Any permit → permit. All notApplicable → notApplicable. Otherwise → deny.
 */
export function permitOverrides(decisions: AccessDecision[]): AccessDecision {
  const applicable = decisions.filter((d) => d.decision !== NA);
  if (applicable.length === 0) return { decision: NA };
  const permit = applicable.find((d) => d.decision === 'permit');
  if (permit) return permit;
  return applicable[0] ?? { decision: 'deny' };
}

/**
 * Any deny → deny. All notApplicable → notApplicable. Otherwise → permit.
 */
export function denyOverrides(decisions: AccessDecision[]): AccessDecision {
  const applicable = decisions.filter((d) => d.decision !== NA);
  if (applicable.length === 0) return { decision: NA };
  const deny = applicable.find((d) => d.decision === 'deny');
  if (deny) return deny;
  return applicable[0] ?? { decision: 'permit' };
}

/**
 * First non-notApplicable decision.
 */
export function firstApplicable(decisions: AccessDecision[]): AccessDecision {
  const first = decisions.find((d) => d.decision !== NA);
  return first ?? { decision: NA };
}

/**
 * Highest priority among applicable; ties resolved by denyOverrides.
 */
export function highestPriority(decisions: AccessDecision[]): AccessDecision {
  const applicable = decisions.filter((d) => d.decision !== NA);
  if (applicable.length === 0) return { decision: NA };
  const withPriority = applicable.map((d) => ({ d, p: d.priority ?? 0 }));
  const maxP = Math.max(...withPriority.map((x) => x.p));
  const top = withPriority.filter((x) => x.p === maxP).map((x) => x.d);
  return denyOverrides(top);
}

const ALGORITHMS: Record<Algorithm, (decisions: AccessDecision[]) => AccessDecision> = {
  permitOverrides,
  denyOverrides,
  firstApplicable,
  highestPriority,
};

/**
 * Combines multiple decisions using the given algorithm.
 */
export function combine(
  algorithm: Algorithm | undefined,
  decisions: AccessDecision[],
): AccessDecision {
  const fn = ALGORITHMS[algorithm ?? 'denyOverrides'];
  return fn(decisions);
}
