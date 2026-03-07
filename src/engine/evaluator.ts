/**
 * JACPoL policy evaluator: target/condition evaluation and policy/rule combination.
 * Framework-agnostic; pure TypeScript.
 */

import type { AccessRequest } from '../interfaces/request.interface';
import type { AccessDecision } from '../interfaces/request.interface';
import type { Obligation, Policy, PolicySet, Rule } from '../interfaces/policy.interface';
import { getOperator } from './operators';
import { combine } from './algorithms';

/** Resolves dot-notation path against request (subject, resource, action, environment). */
function getAttributeValue(request: AccessRequest, path: string): any {
  const parts = path.trim().split('.');
  if (parts.length === 0) return undefined;
  const [root, ...rest] = parts;
  let value: any;
  switch (root) {
    case 'subject':
      value = request.subject;
      break;
    case 'resource':
      value = request.resource;
      break;
    case 'action':
      value = request.action;
      break;
    case 'environment':
      value = request.environment ?? {};
      break;
    default:
      return undefined;
  }
  for (const p of rest) {
    value = value != null && typeof value === 'object' ? value[p] : undefined;
  }
  return value;
}

/** Evaluates a single clause: { operatorKey: param } for one attribute path. */
function evaluateClause(
  attributePath: string,
  operatorSpec: Record<string, any>,
  request: AccessRequest,
): boolean {
  const attributeValue = getAttributeValue(request, attributePath);
  for (const [opName, param] of Object.entries(operatorSpec)) {
    const fn = getOperator(opName);
    if (!fn(attributeValue, param)) return false;
  }
  return true;
}

/**
 * Evaluates a target or condition structure.
 * - {} (object): implicit allOf — every key (attribute path) → operator spec must be true.
 * - [] (array): implicit anyOf — at least one element (sub-condition) must be true.
 * - Explicit: allOf, anyOf, not.
 */
function evaluateConditionImpl(
  condition: Record<string, any> | undefined,
  request: AccessRequest,
): boolean {
  if (condition == null || (typeof condition === 'object' && Object.keys(condition).length === 0)) {
    return true;
  }

  if (Array.isArray(condition)) {
    return condition.some((c) => evaluateConditionImpl(c, request));
  }

  if (typeof condition !== 'object') return false;

  if ('allOf' in condition) {
    const arr = condition.allOf;
    return Array.isArray(arr) && arr.every((c: any) => evaluateConditionImpl(c, request));
  }
  if ('anyOf' in condition) {
    const arr = condition.anyOf;
    return Array.isArray(arr) && arr.some((c: any) => evaluateConditionImpl(c, request));
  }
  if ('not' in condition) {
    return !evaluateConditionImpl(condition.not, request);
  }

  return Object.entries(condition).every(([path, spec]) => {
    if (spec != null && typeof spec === 'object' && !Array.isArray(spec)) {
      return evaluateClause(path, spec, request);
    }
    return false;
  });
}

export function evaluateCondition(
  condition: Record<string, any> | undefined,
  request: AccessRequest,
): boolean {
  return evaluateConditionImpl(condition, request);
}

/** Alias for condition evaluation used for targets (same semantics). */
export function evaluateTarget(
  target: Record<string, any> | undefined,
  request: AccessRequest,
): boolean {
  return evaluateConditionImpl(target, request);
}

function mergeObligations(...obligations: (Obligation | undefined)[]): Obligation | undefined {
  const permit: Record<string, any[]> = {};
  const deny: Record<string, any[]> = {};
  let hasAny = false;
  for (const o of obligations) {
    if (!o) continue;
    if (o.permit) {
      hasAny = true;
      for (const [k, v] of Object.entries(o.permit)) {
        permit[k] = [...(permit[k] ?? []), ...(Array.isArray(v) ? v : [v])];
      }
    }
    if (o.deny) {
      hasAny = true;
      for (const [k, v] of Object.entries(o.deny)) {
        deny[k] = [...(deny[k] ?? []), ...(Array.isArray(v) ? v : [v])];
      }
    }
  }
  if (!hasAny) return undefined;
  return { permit: Object.keys(permit).length ? permit : undefined, deny: Object.keys(deny).length ? deny : undefined };
}

/**
 * Evaluates a single rule: target and condition must match, then effect + obligations.
 */
export function evaluateRule(rule: Rule, request: AccessRequest): AccessDecision {
  if (!evaluateTarget(rule.target, request)) {
    return { decision: 'notApplicable' };
  }
  if (!evaluateConditionImpl(rule.condition, request)) {
    return { decision: 'notApplicable' };
  }
  const obligations = mergeObligations(rule.obligation);
  return {
    decision: rule.effect,
    obligations: obligations ? { ...obligations } : undefined,
    ruleId: rule.id,
    priority: rule.priority,
  };
}

/**
 * Evaluates a policy: combine rule decisions with policy algorithm.
 */
export function evaluatePolicy(policy: Policy, request: AccessRequest): AccessDecision {
  if (!evaluateTarget(policy.target, request)) {
    return { decision: 'notApplicable' };
  }
  const ruleDecisions = (policy.rules ?? []).map((r) => evaluateRule(r, request));
  const combined = combine(policy.algorithm ?? 'denyOverrides', ruleDecisions);
  if (combined.decision === 'notApplicable') return combined;
  const obligations = mergeObligations(policy.obligation, combined.obligations);
  return {
    ...combined,
    policyId: policy.id,
    obligations: obligations ? { ...obligations } : combined.obligations,
    priority: policy.priority ?? combined.priority,
  };
}

/**
 * Evaluates a policy set: combine policy decisions with policy set algorithm.
 */
export function evaluatePolicySet(
  policySet: PolicySet,
  request: AccessRequest,
): AccessDecision {
  if (!evaluateTarget(policySet.target, request)) {
    return { decision: 'notApplicable' };
  }
  const policyDecisions = (policySet.policies ?? []).map((p) =>
    evaluatePolicy(p, request),
  );
  const combined = combine(policySet.algorithm ?? 'denyOverrides', policyDecisions);
  if (combined.decision === 'notApplicable') return combined;
  const obligations = mergeObligations(policySet.obligation, combined.obligations);
  return {
    ...combined,
    policySetId: policySet.id,
    obligations: obligations ? { ...obligations } : combined.obligations,
  };
}

/**
 * Policy evaluator class (for dependency injection and future extension).
 */
export class PolicyEvaluator {
  /**
   * Returns true if the target matches the request (implicit allOf/anyOf as in JACPoL).
   */
  evaluateTarget(
    target: Record<string, any> | undefined,
    request: AccessRequest,
  ): boolean {
    return evaluateTarget(target, request);
  }

  /**
   * Returns true if the condition matches the request.
   */
  evaluateCondition(
    condition: Record<string, any> | undefined,
    request: AccessRequest,
  ): boolean {
    return evaluateCondition(condition, request);
  }

  /**
   * Evaluates a single rule and returns permit/deny/notApplicable.
   */
  evaluateRule(rule: Rule, request: AccessRequest): AccessDecision {
    return evaluateRule(rule, request);
  }

  /**
   * Evaluates a policy (rules combined by algorithm).
   */
  evaluatePolicy(policy: Policy, request: AccessRequest): AccessDecision {
    return evaluatePolicy(policy, request);
  }

  /**
   * Evaluates a policy set (policies combined by algorithm).
   */
  evaluatePolicySet(
    policySet: PolicySet,
    request: AccessRequest,
  ): AccessDecision {
    return evaluatePolicySet(policySet, request);
  }
}
