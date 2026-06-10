import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Cookie-presence check only — the Drizzle adapter is not edge-compatible,
// so real session validation happens via auth() inside each route handler.
// /api/cron/* and /api/webhooks/* are intentionally excluded (own auth).
export function middleware(req: NextRequest) {
  const hasSession =
    req.cookies.has('authjs.session-token') ||
    req.cookies.has('__Secure-authjs.session-token') ||
    req.cookies.has('next-auth.session-token') ||
    req.cookies.has('__Secure-next-auth.session-token');

  if (!hasSession) {
    if (req.nextUrl.pathname.startsWith('/dashboard')) {
      const login = new URL('/login', req.url);
      login.searchParams.set('callbackUrl', req.nextUrl.pathname);
      return NextResponse.redirect(login);
    }
    return Response.json({ error: 'UNAUTHORIZED', code: 'UNAUTHORIZED' }, { status: 401 });
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/api/generate',
    '/api/translate',
    '/api/schedule/:path*',
    '/api/usage',
    '/api/subscribe',
    '/api/media/:path*',
    '/api/trends/:path*',
    '/api/analyzer/:path*',
    '/api/intel/:path*',
    '/api/assistant/:path*',
    '/api/brands/:path*',
    '/api/campaigns/:path*',
    '/api/deals/:path*',
  ],
};
