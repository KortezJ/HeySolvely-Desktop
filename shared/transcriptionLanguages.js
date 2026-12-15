// Deepgram's streaming models and language codes:
// https://developers.deepgram.com/docs/models-languages-overview
const nova3Languages = `
  ab ady af af-ZA ak sq am ar ar-AE ar-SA ar-QA ar-KW ar-SY ar-LB ar-PS ar-JO
  ar-EG ar-SD ar-TD ar-MA ar-DZ ar-TN ar-IQ ar-IR hy as as-IN az eu be bn brx bs bg
  ca ckb zh-HK zh-CN zh-TW hr cs cs-CZ da da-DK dv nl mhr en en-AU en-GB en-IN en-NZ
  et fi nl-BE fr fr-CA gl ka ka-GE de de-DE de-AT de-CH el gu gu-IN ha he hi hu is
  is-IS id it ja kbd kab kln kn ks kk kk-KZ rw kok ko ko-KR ky lv lt lg luo mk ms
  ml mr mn ne kmr no or ps ps-AF fa pl pt pt-BR pt-PT pa pa-IN ro ru sat sr sd si
  sk sl nr es es-419 sw sv sv-SE tl dav ta te th th-TH tn tr tr-TR uk ur ug uz
  uz-UZ ve vi cy fy yo zu
`.trim().split(/\s+/);

const languageNames = new Intl.DisplayNames(['en'], { type: 'language' });
const labels = {
  en: 'English (US)',
  'zh-CN': 'Mandarin (Simplified)',
  'zh-HK': 'Cantonese (Traditional)',
  'zh-TW': 'Mandarin (Traditional)',
  'hi-Latn': 'Hindi (Latin script)',
  taq: 'Tamasheq',
};

// Preserve the established model for existing single-language selections.
const legacyNova2 = new Set('en es fr de pt-BR it nl hi ja ko zh-CN zh-TW ru'.split(' '));
const selections = new Map(nova3Languages.map((language) => [
  language, { model: legacyNova2.has(language) ? 'nova-2' : 'nova-3', language },
]));
selections.set('en-CA', { model: 'nova-3', language: 'multi', language_hint: 'en-CA' });
selections.set('xh', { model: 'nova-3', language: 'multi', language_hint: 'xh' });
selections.set('hi-Latn', { model: 'nova', language: 'hi-Latn' });
selections.set('taq', { model: 'enhanced', language: 'taq' });
selections.set('multi', { model: 'nova-3', language: 'multi' });

export const TRANSCRIPTION_LANGUAGE_OPTIONS = [
  { value: 'multi', label: 'Detect spoken language' },
  ...Array.from(selections.keys()).filter((value) => value !== 'multi')
    .map((value) => ({ value, label: labels[value] || languageNames.of(value) }))
    .sort((a, b) => a.label.localeCompare(b.label, 'en')),
];

/** @param {unknown} value */
export function isTranscriptionLanguage(value) {
  return typeof value === 'string' && selections.has(value);
}

/** @param {string | null | undefined} value */
export function normalizeTranscriptionLanguage(value) {
  return value && isTranscriptionLanguage(value) ? value : 'en';
}

/** @param {string} value */
export function getTranscriptionQuery(value) {
  return new URLSearchParams({
    ...selections.get(normalizeTranscriptionLanguage(value)),
    smart_format: 'true',
    interim_results: 'true',
  });
}
