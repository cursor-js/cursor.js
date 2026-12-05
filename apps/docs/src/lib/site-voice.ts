import { ttsEndpoint, ttsStatic, type TTSProvider } from '@cursor.js/core';

/** Voice and language of the narration recorded for this site's demos. */
export const SITE_VOICE = 'Aoede';
export const SITE_VOICE_LANG = 'en-US';

/**
 * The site narrates its demos the way the docs recommend for public pages: recorded files
 * in `public/voices`, played with `ttsStatic`. In development, `/api/voices` records any line
 * that has no file yet (see src/app/api/voices/route.ts). Lines without a recording fall back
 * to the browser voice.
 */
export function siteVoiceProviders(): TTSProvider[] {
  const recorded = ttsStatic('/voices', { extension: 'wav' });

  return process.env.NODE_ENV === 'development'
    ? [recorded, ttsEndpoint('/api/voices')]
    : [recorded];
}
