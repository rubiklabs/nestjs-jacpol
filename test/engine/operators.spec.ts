import {
  getOperator,
  evaluateOperator,
  OPERATOR_NAMES,
} from '../../src/engine/operators';
import { UnknownOperatorError } from '../../src/errors';

describe('operators', () => {
  describe('equalsTo', () => {
    it('returns true for strict equality', () => {
      expect(evaluateOperator('equalsTo', 'admin', 'admin')).toBe(true);
      expect(evaluateOperator('equalsTo', 1, 1)).toBe(true);
      expect(evaluateOperator('equalsTo', 'admin', 'user')).toBe(false);
    });
  });

  describe('notEquals', () => {
    it('returns true for strict inequality', () => {
      expect(evaluateOperator('notEquals', 'admin', 'user')).toBe(true);
      expect(evaluateOperator('notEquals', 'admin', 'admin')).toBe(false);
    });
  });

  describe('greaterThan / lessThan', () => {
    it('compares numbers', () => {
      expect(evaluateOperator('greaterThan', 5, 10)).toBe(true);
      expect(evaluateOperator('greaterThan', 10, 5)).toBe(false);
      expect(evaluateOperator('lessThan', 10, 5)).toBe(true);
      expect(evaluateOperator('lessThan', 5, 10)).toBe(false);
    });
    it('returns false for null', () => {
      expect(evaluateOperator('greaterThan', 5, null)).toBe(false);
      expect(evaluateOperator('lessThan', 5, undefined)).toBe(false);
    });
  });

  describe('greaterThanOrEquals / lessThanOrEquals', () => {
    it('compares inclusively', () => {
      expect(evaluateOperator('greaterThanOrEquals', 5, 5)).toBe(true);
      expect(evaluateOperator('lessThanOrEquals', 5, 5)).toBe(true);
    });
  });

  describe('in / notIn', () => {
    it('checks array membership', () => {
      expect(evaluateOperator('in', ['read', 'write'], 'read')).toBe(true);
      expect(evaluateOperator('in', ['read', 'write'], 'delete')).toBe(false);
      expect(evaluateOperator('notIn', ['read', 'write'], 'delete')).toBe(true);
      expect(evaluateOperator('notIn', ['read', 'write'], 'read')).toBe(false);
    });
  });

  describe('contains / startsWith / endsWith', () => {
    it('string operations', () => {
      // evaluateOperator(name, param, attributeValue) → fn(attributeValue, param)
      expect(evaluateOperator('contains', 'oo', 'foo')).toBe(true);
      expect(evaluateOperator('contains', 'oo', 'bar')).toBe(false);
      expect(evaluateOperator('startsWith', 'hel', 'hello')).toBe(true);
      expect(evaluateOperator('endsWith', 'rld', 'world')).toBe(true);
    });
    it('returns false for non-strings', () => {
      expect(evaluateOperator('contains', 123, '2')).toBe(false);
    });
  });

  describe('like', () => {
    it('glob * as wildcard', () => {
      expect(evaluateOperator('like', 'user:*', 'user:123')).toBe(true);
      expect(evaluateOperator('like', 'doc-*', 'doc-42')).toBe(true);
      expect(evaluateOperator('like', 'doc-*', 'doc42')).toBe(false);
    });
  });

  describe('between', () => {
    it('min max string format, both inclusive', () => {
      expect(evaluateOperator('between', '09:00 18:00', '12:00')).toBe(true);
      expect(evaluateOperator('between', '09:00 18:00', '09:00')).toBe(true);
      expect(evaluateOperator('between', '09:00 18:00', '18:00')).toBe(true);
      expect(evaluateOperator('between', '09:00 18:00', '08:59')).toBe(false);
      expect(evaluateOperator('between', '09:00 18:00', '18:01')).toBe(false);
    });
  });

  describe('exists', () => {
    it('returns true when not null/undefined', () => {
      expect(evaluateOperator('exists', undefined, 'x')).toBe(true);
      expect(evaluateOperator('exists', undefined, undefined)).toBe(false);
      expect(evaluateOperator('exists', undefined, null)).toBe(false);
      expect(evaluateOperator('exists', undefined, '')).toBe(false);
      expect(evaluateOperator('exists', undefined, 'ok')).toBe(true);
    });
  });

  describe('regex', () => {
    it('tests string against regex param', () => {
      expect(evaluateOperator('regex', '^user', 'user-1')).toBe(true);
      expect(evaluateOperator('regex', '^[a-z]+$', 'hello')).toBe(true);
      expect(evaluateOperator('regex', '^[a-z]+$', 'hello1')).toBe(false);
    });
  });

  describe('getOperator', () => {
    it('throws UnknownOperatorError for unknown operator', () => {
      expect(() => getOperator('unknownOp')).toThrow(UnknownOperatorError);
      expect(() => getOperator('unknownOp')).toThrow('Unknown operator');
    });
  });

  describe('OPERATOR_NAMES', () => {
    it('includes all built-in operators', () => {
      expect(OPERATOR_NAMES).toContain('equalsTo');
      expect(OPERATOR_NAMES).toContain('like');
      expect(OPERATOR_NAMES).toContain('between');
    });
  });
});
