import { router, useLocalSearchParams } from 'expo-router';

import { GameForm } from '@/components/game-form';
import { errorMessage } from '@/lib/errors';
import { useGame, useGameAction } from '@/lib/games';

export default function EditGame() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const game = useGame(id);
  const update = useGameAction('update_game', id);
  if (!game.data) return null;
  return (
    <GameForm
      initial={game.data}
      busy={update.isPending}
      error={update.isError ? errorMessage(update.error) : null}
      onSubmit={(v) => update.mutate({ p_game: id, ...v }, { onSuccess: () => router.back() })}
    />
  );
}
