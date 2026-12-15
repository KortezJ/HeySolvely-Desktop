// Gemini's documented text input and output languages:
// https://docs.cloud.google.com/gemini/platform/models/google-models#language-support
const languageCodes = `
  af sq am ar hy as az eu be bn bs bg ca ceb zh-Hans zh-Hant co hr cs da dv nl en
  eo et fil fi fr fy gl ka de el gu ht ha haw he hi hmn hu is ig id ga it ja jv kn
  kk km ko kri ku ky lo la lv lt lb mk mg ms ml mt mi mr mni-Mtei mn my ne no ny
  or ps fa pl pt pt-BR pt-PT pa ro ru sm gd sr st sn sd si sk sl so es su sw sv
  tg ta te th tr uk ur ug uz vi cy xh yi yo zu
`.trim().split(/\s+/);

const codes = new Set(['auto', ...languageCodes]);
const names = new Intl.DisplayNames(['en'], { type: 'language' });

/** @param {unknown} value */
export function isResponseLanguage(value) {
  return typeof value === 'string' && codes.has(value);
}

/** @param {string} value */
export function getResponseLanguageName(value) {
  return value !== 'auto' && isResponseLanguage(value) ? names.of(value) : undefined;
}

export const RESPONSE_LANGUAGE_OPTIONS = [
  { value: 'auto', label: 'Match the input language' },
  ...languageCodes.map((value) => ({ value, label: names.of(value) }))
    .sort((a, b) => a.label.localeCompare(b.label, 'en')),
];
