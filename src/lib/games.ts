import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { supabase } from './supabase';

export type GameStatus = 'draft' | 'waiting' | 'active' | 'ended';
export type Admission = 'open' | 'approval';
export type EndMode = 'countdown' | 'fixed' | 'unlimited';
export type MemberStatus = 'pending' | 'approved' | 'rejected' | 'removed';

export type Game = {
  id: string;
  organizer_id: string;
  name: string;
  description: string | null;
  status: GameStatus;
  admission: Admission;
  admissions_closed: boolean;
  end_mode: EndMode;
  duration_minutes: number | null;
  max_players: number | null;
  join_code: string;
  starts_at: string | null;
  ends_at: string | null;
  ended_at: string | null;
};

export type Member = {
  user_id: string;
  status: MemberStatus;
  score: number;
  species_count: number;
  score_reached_at: string | null;
  joined_at: string;
  profiles: { display_name: string | null } | null;
};

const GAME_COLUMNS =
  'id, organizer_id, name, description, status, admission, admissions_closed, end_mode, duration_minutes, max_players, join_code, starts_at, ends_at, ended_at';

/** Server clock offset (server minus device, ms), so timers never trust the phone's clock. */
let clockOffsetMs = 0;
export async function syncServerClock() {
  const before = Date.now();
  const { data, error } = await supabase.rpc('server_now');
  if (error || !data) return;
  const after = Date.now();
  clockOffsetMs = new Date(data as string).getTime() - (before + after) / 2;
}
export const serverNow = () => Date.now() + clockOffsetMs;

/** Same rule as the database: an active game past its deadline is ended. */
export function effectiveStatus(g: Pick<Game, 'status' | 'ends_at'>): GameStatus {
  if (g.status === 'active' && g.ends_at && new Date(g.ends_at).getTime() <= serverNow()) return 'ended';
  return g.status;
}

export function useMyGames(userId: string | undefined) {
  return useQuery({
    queryKey: ['games', 'mine', userId],
    enabled: !!userId,
    queryFn: async () => {
      const [organized, memberships] = await Promise.all([
        supabase.from('games').select(GAME_COLUMNS).eq('organizer_id', userId!).order('created_at', { ascending: false }),
        supabase
          .from('game_members')
          .select(`status, games!inner(${GAME_COLUMNS})`)
          .eq('user_id', userId!)
          .in('status', ['pending', 'approved']),
      ]);
      if (organized.error) throw organized.error;
      if (memberships.error) throw memberships.error;
      const joined = (memberships.data as unknown as { status: MemberStatus; games: Game }[]).map((m) => ({
        ...m.games,
        myStatus: m.status,
      }));
      return { organized: organized.data as Game[], joined };
    },
  });
}

export function useGame(gameId: string | undefined) {
  return useQuery({
    queryKey: ['game', gameId],
    enabled: !!gameId,
    queryFn: async () => {
      const { data, error } = await supabase.from('games').select(GAME_COLUMNS).eq('id', gameId!).single();
      if (error) throw error;
      return data as Game;
    },
  });
}

export function useMembers(gameId: string | undefined) {
  return useQuery({
    queryKey: ['members', gameId],
    enabled: !!gameId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('game_members')
        .select('user_id, status, score, species_count, score_reached_at, joined_at, profiles(display_name)')
        .eq('game_id', gameId!)
        .order('joined_at');
      if (error) throw error;
      return data as unknown as Member[];
    },
  });
}

/** Live updates: refetch when this game's row or memberships change. */
export function useGameRealtime(gameId: string | undefined) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!gameId) return;
    const channel = supabase
      .channel(`game:${gameId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'games', filter: `id=eq.${gameId}` }, () =>
        qc.invalidateQueries({ queryKey: ['game', gameId] }),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'game_members', filter: `game_id=eq.${gameId}` },
        () => qc.invalidateQueries({ queryKey: ['members', gameId] }),
      )
      .subscribe((status) => {
        // After a reconnect, refetch everything so stale state is replaced.
        if (status === 'SUBSCRIBED') {
          qc.invalidateQueries({ queryKey: ['game', gameId] });
          qc.invalidateQueries({ queryKey: ['members', gameId] });
        }
      });
    return () => {
      supabase.removeChannel(channel);
    };
  }, [gameId, qc]);
}

/** Milliseconds left until ends_at by server time, ticking every second; null when there is no deadline. */
export function useRemaining(endsAt: string | null | undefined) {
  const [now, setNow] = useState(serverNow());
  useEffect(() => {
    if (!endsAt) return;
    const t = setInterval(() => setNow(serverNow()), 1000);
    return () => clearInterval(t);
  }, [endsAt]);
  if (!endsAt) return null;
  return Math.max(0, new Date(endsAt).getTime() - now);
}

export function formatRemaining(ms: number) {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

type RpcArgs = Record<string, unknown>;
/** Calls a server function and refreshes game data afterwards. */
export function useGameAction<T = unknown>(fn: string, gameId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: RpcArgs) => {
      const { data, error } = await supabase.rpc(fn, args);
      if (error) throw error;
      return data as T;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['games'] });
      if (gameId) {
        qc.invalidateQueries({ queryKey: ['game', gameId] });
        qc.invalidateQueries({ queryKey: ['members', gameId] });
      }
    },
  });
}
