import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { Language } from '@/i18n';
import { supabase } from './supabase';

export type Profile = { user_id: string; display_name: string | null; language: Language };

export function useProfile(userId: string | undefined) {
  return useQuery({
    queryKey: ['profile', userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('user_id, display_name, language')
        .eq('user_id', userId!)
        .maybeSingle();
      if (error) throw error;
      return data as Profile | null;
    },
  });
}

/** All writes go through server functions; see supabase/migrations. */
export function useUpdateProfile(userId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { display_name?: string; language?: Language }) => {
      const { error } = await supabase.rpc('update_profile', {
        p_display_name: input.display_name ?? null,
        p_language: input.language ?? null,
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['profile', userId] }),
  });
}
