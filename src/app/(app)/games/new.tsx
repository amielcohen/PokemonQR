import { router } from 'expo-router';

import { GameForm } from '@/components/game-form';
import { errorMessage } from '@/lib/errors';
import { useGameAction } from '@/lib/games';

export default function NewGame() {
  const create = useGameAction<string>('create_game');
  return (
    <GameForm
      busy={create.isPending}
      error={create.isError ? errorMessage(create.error) : null}
      onSubmit={(v) => create.mutate(v, { onSuccess: (id) => router.replace(`/games/${id}`) })}
    />
  );
}
