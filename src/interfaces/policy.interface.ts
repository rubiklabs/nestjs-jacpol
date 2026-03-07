/**
 * JACPoL policy language types (WISTP 2017).
 */

export type Effect = 'permit' | 'deny';
export type Algorithm =
  | 'permitOverrides'
  | 'denyOverrides'
  | 'firstApplicable'
  | 'highestPriority';
export type Decision = 'permit' | 'deny' | 'notApplicable';

export interface Obligation {
  permit?: Record<string, any[]>;
  deny?: Record<string, any[]>;
}

export interface Rule {
  id: string;
  target?: Record<string, any>;
  condition?: Record<string, any>;
  effect: Effect;
  obligation?: Obligation;
  priority?: number;
}

export interface Policy {
  id: string;
  target?: Record<string, any>;
  rules: Rule[];
  algorithm?: Algorithm;
  obligation?: Obligation;
  priority?: number;
}

export interface PolicySet {
  id: string;
  target?: Record<string, any>;
  policies: Policy[];
  algorithm?: Algorithm;
  obligation?: Obligation;
  priority?: number;
}
