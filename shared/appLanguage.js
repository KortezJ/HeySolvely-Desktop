export const APP_LANGUAGE_OPTIONS = [
  { value: 'system', label: 'System' },
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Español' },
];

export function resolveAppLanguage(preference, systemLanguages = []) {
  const selected = APP_LANGUAGE_OPTIONS.find(({ value }) => value === preference)?.value ?? 'system';
  if (selected !== 'system') return { preference: selected, locale: selected };

  for (const language of systemLanguages) {
    const code = String(language).toLowerCase().split(/[-_]/)[0];
    if (code === 'en' || code === 'es') return { preference: selected, locale: code };
  }

  return { preference: selected, locale: 'en' };
}
