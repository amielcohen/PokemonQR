import i18n from '@/i18n';

/** Server functions raise short codes (e.g. 'game_ended'); map them to translated text. */
export function errorMessage(err: unknown): string {
  const code = typeof err === 'object' && err && 'message' in err ? String((err as { message: unknown }).message) : '';
  const key = `errors.${code}`;
  return i18n.exists(key) ? i18n.t(key) : i18n.t('errors.generic');
}
