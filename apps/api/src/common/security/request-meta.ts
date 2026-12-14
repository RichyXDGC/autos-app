import type { Request } from 'express';

export interface RequestMeta {
  ip: string;
  userAgent: string | null;
}

export function getRequestMeta(req: Request): RequestMeta {
  const forwarded = req.headers['x-forwarded-for'];
  const forwardedIp = Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0];
  const ip = (forwardedIp?.trim() || req.ip || req.socket.remoteAddress || 'unknown').slice(0, 45);
  const userAgent = (req.headers['user-agent'] ?? '').slice(0, 512) || null;
  return { ip, userAgent };
}
