import { useQuery } from '@tanstack/react-query';
import QRCode from 'qrcode';

import { getSpecies, catalog, type ItemId } from '@/catalog';
import { supabase } from './supabase';

export type GameCode = {
  id: string;
  species_id: number | null;
  item_id: ItemId | null;
  max_redemptions: number | null;
  redemption_count: number;
  enabled: boolean;
  qr_codes: { token: string; short_code: string };
  game_code_notes: { note: string } | null;
};

/** A reward is a species or an item; keys look like "s25" or "i-rare_candy" in routes. */
export type RewardKey = `s${number}` | `i-${string}`;
export const rewardKey = (c: Pick<GameCode, 'species_id' | 'item_id'>): RewardKey =>
  c.species_id ? `s${c.species_id}` : `i-${c.item_id}`;

export function parseRewardKey(key: string): { species_id: number } | { item_id: ItemId } | null {
  if (/^s\d+$/.test(key)) {
    const id = Number(key.slice(1));
    return getSpecies(id) ? { species_id: id } : null;
  }
  if (key.startsWith('i-')) {
    const id = key.slice(2) as ItemId;
    return catalog.items.some((i) => i.id === id) ? { item_id: id } : null;
  }
  return null;
}

export function rewardName(c: { species_id: number | null; item_id: string | null }) {
  if (c.species_id) return getSpecies(c.species_id)?.name ?? `#${c.species_id}`;
  return catalog.items.find((i) => i.id === c.item_id)?.name ?? String(c.item_id);
}

/** What the printed QR encodes: an opaque token that says nothing about the reward. */
export const qrPayload = (token: string) => `PTH1:${token}`;

export const qrSvg = (token: string, size = 256) =>
  QRCode.toString(qrPayload(token), { type: 'svg', margin: 1, width: size, errorCorrectionLevel: 'M' });

export function useGameCodes(gameId: string | undefined) {
  return useQuery({
    queryKey: ['codes', gameId],
    enabled: !!gameId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('game_codes')
        .select('id, species_id, item_id, max_redemptions, redemption_count, enabled, qr_codes(token, short_code), game_code_notes(note)')
        .eq('game_id', gameId!)
        .order('created_at');
      if (error) throw error;
      return data as unknown as GameCode[];
    },
  });
}

export type CodeStats = { codes: number; used: number; remaining: number | null };

/** Counters per reward: codes, successful redemptions, remaining capacity (null = unlimited). */
export function statsByReward(codes: GameCode[]) {
  const map = new Map<RewardKey, CodeStats>();
  for (const c of codes) {
    const k = rewardKey(c);
    const s = map.get(k) ?? { codes: 0, used: 0, remaining: 0 };
    s.codes += 1;
    s.used += c.redemption_count;
    if (!c.enabled) {
      // disabled codes add no capacity
    } else if (c.max_redemptions === null || s.remaining === null) {
      s.remaining = null;
    } else {
      s.remaining += Math.max(0, c.max_redemptions - c.redemption_count);
    }
    map.set(k, s);
  }
  return map;
}
