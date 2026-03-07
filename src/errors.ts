/**
 * JACPoL error hierarchy. Engine and adapter errors extend JacpolError.
 */

export class JacpolError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
  ) {
    super(message);
    this.name = 'JacpolError';
    Object.setPrototypeOf(this, JacpolError.prototype);
  }
}

export class UnknownOperatorError extends JacpolError {
  constructor(operator: string) {
    super(`Unknown operator: ${operator}`, 'UNKNOWN_OPERATOR');
    this.name = 'UnknownOperatorError';
    Object.setPrototypeOf(this, UnknownOperatorError.prototype);
  }
}

export class PolicyNotFoundError extends JacpolError {
  constructor(id: string) {
    super(`Policy or PolicySet not found: ${id}`, 'POLICY_NOT_FOUND');
    this.name = 'PolicyNotFoundError';
    Object.setPrototypeOf(this, PolicyNotFoundError.prototype);
  }
}

export class AdapterError extends JacpolError {
  constructor(message: string, public readonly cause?: unknown) {
    super(message, 'ADAPTER_ERROR');
    this.name = 'AdapterError';
    Object.setPrototypeOf(this, AdapterError.prototype);
  }
}

export class EvaluationError extends JacpolError {
  constructor(message: string, public readonly cause?: unknown) {
    super(message, 'EVALUATION_ERROR');
    this.name = 'EvaluationError';
    Object.setPrototypeOf(this, EvaluationError.prototype);
  }
}
