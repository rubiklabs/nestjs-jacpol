import {
  evaluateTarget,
  evaluateCondition,
  evaluateRule,
  evaluatePolicy,
  evaluatePolicySet,
  PolicyEvaluator,
} from '../../src/engine/evaluator';
import type { AccessRequest } from '../../src/interfaces/request.interface';
import type { Policy, PolicySet, Rule } from '../../src/interfaces/policy.interface';

const baseRequest: AccessRequest = {
  subject: { id: 'u1', role: 'user' },
  resource: { type: 'document', id: 'd1' },
  action: 'read',
  environment: { time: '14:00', weekday: 'monday' },
};

describe('evaluator', () => {
  describe('evaluateTarget / evaluateCondition', () => {
    it('empty or undefined returns true', () => {
      expect(evaluateTarget(undefined, baseRequest)).toBe(true);
      expect(evaluateCondition(undefined, baseRequest)).toBe(true);
      expect(evaluateCondition({}, baseRequest)).toBe(true);
    });
  });

  describe('1. Basit permit', () => {
    it('action matches, effect permit → permit', () => {
      const rule: Rule = { id: 'r1', effect: 'permit' };
      const policy: Policy = { id: 'p1', rules: [rule] };
      const decision = evaluatePolicy(policy, baseRequest);
      expect(decision.decision).toBe('permit');
    });
  });

  describe('2. Basit deny', () => {
    it('action matches, effect deny → deny', () => {
      const rule: Rule = { id: 'r1', effect: 'deny' };
      const policy: Policy = { id: 'p1', rules: [rule] };
      const decision = evaluatePolicy(policy, baseRequest);
      expect(decision.decision).toBe('deny');
    });
  });

  describe('3. Target miss', () => {
    it('target does not match → notApplicable', () => {
      const policy: Policy = {
        id: 'p1',
        target: { 'resource.type': { equalsTo: 'report' } },
        rules: [{ id: 'r1', effect: 'permit' }],
      };
      const decision = evaluatePolicy(policy, baseRequest);
      expect(decision.decision).toBe('notApplicable');
    });
  });

  describe('4. Implicit allOf', () => {
    it('object condition: all keys must be true', () => {
      const condition = {
        'subject.role': { equalsTo: 'user' },
        'resource.type': { equalsTo: 'document' },
      };
      expect(evaluateCondition(condition, baseRequest)).toBe(true);
      expect(
        evaluateCondition(
          { ...condition, 'subject.role': { equalsTo: 'admin' } },
          baseRequest,
        ),
      ).toBe(false);
    });
  });

  describe('5. Implicit anyOf', () => {
    it('array condition: at least one must be true', () => {
      const condition = [
        { 'subject.role': { equalsTo: 'admin' } },
        { 'subject.role': { equalsTo: 'user' } },
      ];
      expect(evaluateCondition(condition, baseRequest)).toBe(true);
      expect(
        evaluateCondition(
          [
            { 'subject.role': { equalsTo: 'admin' } },
            { 'subject.role': { equalsTo: 'guest' } },
          ],
          baseRequest,
        ),
      ).toBe(false);
    });
  });

  describe('6. Nested not', () => {
    it('not equalsTo saturday', () => {
      expect(
        evaluateCondition(
          { not: { 'environment.weekday': { equalsTo: 'saturday' } } },
          baseRequest,
        ),
      ).toBe(true);
      expect(
        evaluateCondition(
          { not: { 'environment.weekday': { equalsTo: 'monday' } } },
          baseRequest,
        ),
      ).toBe(false);
    });
  });

  describe('7. Between operator', () => {
    it('time range check', () => {
      expect(
        evaluateCondition(
          { 'environment.time': { between: '09:00 18:00' } },
          baseRequest,
        ),
      ).toBe(true);
      expect(
        evaluateCondition(
          { 'environment.time': { between: '18:00 22:00' } },
          baseRequest,
        ),
      ).toBe(false);
    });
  });

  describe('8. Like operator', () => {
    it('wildcard path matching', () => {
      expect(
        evaluateCondition(
          { 'resource.type': { like: 'doc*' } },
          { ...baseRequest, resource: { type: 'document' } },
        ),
      ).toBe(true);
      expect(
        evaluateCondition(
          { 'resource.type': { like: 'report*' } },
          { ...baseRequest, resource: { type: 'document' } },
        ),
      ).toBe(false);
    });
  });

  describe('9. Dot-notation attribute', () => {
    it('subject.role resolves to request.subject.role', () => {
      expect(
        evaluateCondition(
          { 'subject.role': { equalsTo: 'user' } },
          baseRequest,
        ),
      ).toBe(true);
      expect(
        evaluateCondition(
          { 'subject.role': { in: ['admin', 'editor'] } },
          baseRequest,
        ),
      ).toBe(false);
    });
  });

  describe('10. Algorithm permitOverrides', () => {
    it('deny + permit → permit', () => {
      const policy: Policy = {
        id: 'p1',
        algorithm: 'permitOverrides',
        rules: [
          { id: 'r1', effect: 'deny' },
          { id: 'r2', effect: 'permit' },
        ],
      };
      const decision = evaluatePolicy(policy, baseRequest);
      expect(decision.decision).toBe('permit');
    });
  });

  describe('11. Algorithm denyOverrides', () => {
    it('permit + deny → deny', () => {
      const policy: Policy = {
        id: 'p1',
        algorithm: 'denyOverrides',
        rules: [
          { id: 'r1', effect: 'permit' },
          { id: 'r2', effect: 'deny' },
        ],
      };
      const decision = evaluatePolicy(policy, baseRequest);
      expect(decision.decision).toBe('deny');
    });
  });

  describe('12. Algorithm firstApplicable', () => {
    it('returns first applicable decision', () => {
      const policy: Policy = {
        id: 'p1',
        algorithm: 'firstApplicable',
        rules: [
          { id: 'r1', target: { 'subject.role': { equalsTo: 'admin' } }, effect: 'deny' },
          { id: 'r2', effect: 'permit' },
        ],
      };
      const decision = evaluatePolicy(policy, baseRequest);
      expect(decision.decision).toBe('permit');
      expect(decision.ruleId).toBe('r2');
    });
  });

  describe('13. Algorithm highestPriority', () => {
    it('returns highest priority applicable; tie → denyOverrides', () => {
      const policy: Policy = {
        id: 'p1',
        algorithm: 'highestPriority',
        rules: [
          { id: 'r1', effect: 'permit', priority: 1 },
          { id: 'r2', effect: 'deny', priority: 10 },
          { id: 'r3', effect: 'permit', priority: 10 },
        ],
      };
      const decision = evaluatePolicy(policy, baseRequest);
      expect(decision.decision).toBe('deny');
      expect(decision.ruleId).toBe('r2');
    });
  });

  describe('14. Default deny', () => {
    it('no policy applicable → notApplicable; policy set level then deny by PDP', () => {
      const policySet: PolicySet = {
        id: 'ps1',
        target: { 'resource.type': { equalsTo: 'report' } },
        policies: [{ id: 'p1', rules: [{ id: 'r1', effect: 'permit' }] }],
      };
      const decision = evaluatePolicySet(policySet, baseRequest);
      expect(decision.decision).toBe('notApplicable');
    });
  });

  describe('PolicyEvaluator class', () => {
    it('delegates to same logic', () => {
      const evaluator = new PolicyEvaluator();
      const rule: Rule = { id: 'r1', effect: 'permit' };
      expect(evaluator.evaluateRule(rule, baseRequest).decision).toBe('permit');
      expect(evaluator.evaluateTarget({ 'action': { equalsTo: 'read' } }, baseRequest)).toBe(true);
    });
  });
});
