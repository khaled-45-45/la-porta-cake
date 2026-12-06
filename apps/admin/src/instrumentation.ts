// Runs once when the dashboard server starts. Wrong settings (no database, an http
// storefront in production, a malformed Blob host) stop it at once instead of failing on
// the first request.
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { readAdminEnv } = await import('./lib/env');
    readAdminEnv();
  }
}
