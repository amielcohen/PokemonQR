import type { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { supabase } from './supabase';

WebBrowser.maybeCompleteAuthSession();

type AuthState = { session: Session | null; loading: boolean };

const AuthContext = createContext<AuthState>({ session: null, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, loading: true });

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setState({ session: data.session, loading: false }));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setState({ session, loading: false });
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

/**
 * Google sign-in through Supabase OAuth in an in-app browser tab (PKCE).
 * Works in development builds and release APKs without registering signing-key SHA-1s.
 */
export async function signInWithGoogle(): Promise<'ok' | 'cancelled'> {
  const redirectTo = Linking.createURL('auth-callback');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw error;

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return 'cancelled';

  const { queryParams } = Linking.parse(result.url);
  const code = typeof queryParams?.code === 'string' ? queryParams.code : null;
  if (!code) {
    const description = queryParams?.error_description;
    throw new Error(typeof description === 'string' ? description : 'Sign-in failed');
  }
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) throw exchangeError;
  return 'ok';
}

export const signOut = () => supabase.auth.signOut();

/**
 * Temporary test sign-in without a Google account: each call creates a new anonymous Supabase
 * user, so one phone can play as several people (sign out, sign in again = new player).
 * Shown in development builds, or anywhere with EXPO_PUBLIC_TEST_LOGIN=true. Needs
 * "Allow anonymous sign-ins" enabled in Supabase (Authentication > Sign In / Providers).
 */
export const testLoginEnabled = __DEV__ || process.env.EXPO_PUBLIC_TEST_LOGIN === 'true';

export async function signInAsTester(): Promise<void> {
  const { error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
}
