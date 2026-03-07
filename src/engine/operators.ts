/**
 * JACPoL comparison operators for target/condition evaluation.
 * Each operator: (attributeValue: any, param: any) => boolean
 */

import { UnknownOperatorError } from '../errors';

export type OperatorFn = (attributeValue: any, param: any) => boolean;

const equalsTo: OperatorFn = (attributeValue, param) => attributeValue === param;

const notEquals: OperatorFn = (attributeValue, param) => attributeValue !== param;

const greaterThan: OperatorFn = (a, b) => {
  if (a == null || b == null) return false;
  return Number(a) > Number(b);
};

const lessThan: OperatorFn = (a, b) => {
  if (a == null || b == null) return false;
  return Number(a) < Number(b);
};

const greaterThanOrEquals: OperatorFn = (a, b) => {
  if (a == null || b == null) return false;
  return Number(a) >= Number(b);
};

const lessThanOrEquals: OperatorFn = (a, b) => {
  if (a == null || b == null) return false;
  return Number(a) <= Number(b);
};

const inOp: OperatorFn = (attributeValue, param) => {
  const arr = Array.isArray(param) ? param : [param];
  return arr.includes(attributeValue);
};

const notIn: OperatorFn = (attributeValue, param) => !inOp(attributeValue, param);

const contains: OperatorFn = (attributeValue, param) => {
  if (typeof attributeValue !== 'string' || typeof param !== 'string') return false;
  return attributeValue.includes(param);
};

const startsWith: OperatorFn = (attributeValue, param) => {
  if (typeof attributeValue !== 'string' || typeof param !== 'string') return false;
  return attributeValue.startsWith(param);
};

const endsWith: OperatorFn = (attributeValue, param) => {
  if (typeof attributeValue !== 'string' || typeof param !== 'string') return false;
  return attributeValue.endsWith(param);
};

/** Glob pattern: * as wildcard, converted to regex. */
const like: OperatorFn = (attributeValue, param) => {
  if (typeof attributeValue !== 'string' || typeof param !== 'string') return false;
  const escaped = param.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  const re = new RegExp(`^${escaped}$`);
  return re.test(attributeValue);
};

/** Param: "min max" string, both inclusive. */
const between: OperatorFn = (attributeValue, param) => {
  if (attributeValue == null) return false;
  const str = typeof param === 'string' ? param : String(param);
  const parts = str.trim().split(/\s+/);
  if (parts.length < 2) return false;
  const min = parts[0];
  const max = parts[1];
  const val = String(attributeValue);
  return val >= min && val <= max;
};

const exists: OperatorFn = (attributeValue) => attributeValue != null && attributeValue !== '';

const regex: OperatorFn = (attributeValue, param) => {
  if (attributeValue == null) return false;
  const str = String(attributeValue);
  try {
    const re = typeof param === 'string' ? new RegExp(param) : new RegExp(String(param));
    return re.test(str);
  } catch {
    return false;
  }
};

const OPERATORS: Record<string, OperatorFn> = {
  equalsTo,
  notEquals,
  greaterThan,
  lessThan,
  greaterThanOrEquals,
  lessThanOrEquals,
  in: inOp,
  notIn,
  contains,
  startsWith,
  endsWith,
  like,
  between,
  exists,
  regex,
};

/**
 * Returns the operator function for the given name.
 * @throws UnknownOperatorError if operator is not registered
 */
export function getOperator(name: string): OperatorFn {
  const fn = OPERATORS[name];
  if (!fn) throw new UnknownOperatorError(name);
  return fn;
}

/**
 * Evaluates a single operator expression: { operatorName: param } against attributeValue.
 * @returns true if the condition is satisfied
 */
export function evaluateOperator(
  operatorName: string,
  param: any,
  attributeValue: any,
): boolean {
  const fn = getOperator(operatorName);
  return fn(attributeValue, param);
}

/**
 * Registry of all built-in operator names (for validation/documentation).
 */
export const OPERATOR_NAMES = Object.keys(OPERATORS);
