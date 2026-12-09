/**
 * Rewrites incoming deep links before Expo Router matches them.
 *
 * Google sign-in returns to `pokemonqr://auth-callback?code=...`. The code is exchanged in
 * `signInWithGoogle` (src/lib/auth.tsx), but Android also delivers that link to the router,
 * which has no `auth-callback` screen and would show "Unmatched route".
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  try {
    if (path.includes('auth-callback')) {
      // Already running: stay on the current screen. Cold start from the link: go home.
      return initial ? '/' : null;
    }
    return path;
  } catch {
    return '/';
  }
}
