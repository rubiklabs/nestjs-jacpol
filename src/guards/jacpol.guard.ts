/**
 * Guard that enforces JACPoL policy for the current request.
 * Uses @RequirePolicy metadata; no metadata => allow (guard is optional).
 */

import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AccessRequest } from '../interfaces/request.interface';
import { JACPOL_POLICY_META } from '../jacpol.constants';
import type { PolicyMeta } from '../decorators/policy.decorator';
import type { PdpService } from '../core/pdp.service';

declare global {
  namespace Express {
    interface Request {
      jacpolObligations?: import('../interfaces/policy.interface').Obligation;
    }
  }
}

@Injectable()
export class JacpolGuard implements CanActivate {
  constructor(
    private readonly pdp: PdpService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const meta = this.reflector.get<PolicyMeta | undefined>(
      JACPOL_POLICY_META,
      context.getHandler(),
    );
    if (!meta) return true;

    const req = context.switchToHttp().getRequest();
    const subject = req.user != null && typeof req.user === 'object' ? req.user : {};
    const resource: Record<string, any> = { ...(meta.resource ?? {}) };
    if (req.params?.id) resource.id = req.params.id;
    const now = new Date();
    const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const environment: Record<string, any> = {
      ip: req.ip ?? req.connection?.remoteAddress,
      time: now.toTimeString().slice(0, 5),
      weekday: weekdays[now.getDay()],
      date: now.toISOString().slice(0, 10),
      userAgent: req.get?.('user-agent'),
      ...(meta.environment ?? {}),
    };

    const accessRequest: AccessRequest = {
      subject,
      resource,
      action: meta.action,
      environment,
    };

    const decision = await this.pdp.evaluate(accessRequest);

    if (decision.decision === 'deny') {
      throw new ForbiddenException(decision.reason ?? 'Forbidden');
    }

    if (decision.obligations) {
      req.jacpolObligations = decision.obligations;
    }

    return true;
  }
}
