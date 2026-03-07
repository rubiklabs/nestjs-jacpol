/**
 * Parameter decorator to extract the policy subject from the request (default: req.user).
 */

import { createParamDecorator, ExecutionContext } from '@nestjs/common';

/**
 * Extracts the subject for JACPoL from the request.
 * @param data - Optional path on the request (e.g. 'user', 'auth'). Default: 'user' (req.user).
 */
export const PolicySubject = createParamDecorator(
  (data: string | undefined, ctx: ExecutionContext): Record<string, any> => {
    const req = ctx.switchToHttp().getRequest();
    const path = data ?? 'user';
    const value = path ? req[path] : req;
    return value != null && typeof value === 'object' ? value : {};
  },
);
