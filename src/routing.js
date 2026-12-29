// Hash routing for Verify. Root (no hash or "#/") is the public landing
// page; app pages stay behind owner login; verify links are public.
export function parseRouteHash(hash) {
  const path = String(hash || '').replace(/^#/, '');
  const verify = path.match(/^\/verify\/([A-Za-z0-9]+)$/);
  if (verify) return { page: 'verify', token: verify[1] };
  const botVerify = path.match(/^\/bot-verify\/([A-Za-z0-9]+)$/);
  if (botVerify) return { page: 'bot-verify', token: botVerify[1] };
  if (path === '' || path === '/') return { page: 'landing' };
  if (path.startsWith('/login')) return { page: 'login' };
  if (path.startsWith('/register')) return { page: 'register' };
  if (path.startsWith('/create')) return { page: 'create' };
  if (path.startsWith('/users')) return { page: 'users' };
  if (path.startsWith('/subscription')) return { page: 'subscription' };
  if (path.startsWith('/custom-auth')) return { page: 'custom-auth' };
  if (path.startsWith('/dashboard')) return { page: 'dashboard' };
  return { page: 'landing' };
}

export const GATED_PAGES = ['dashboard', 'create', 'users', 'subscription', 'custom-auth'];
