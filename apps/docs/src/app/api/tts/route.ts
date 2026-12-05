// The hosted Gemini TTS service (license keys and an approval queue) was retired when cursor.js
// became open source. Old GeminiTTSPlugin clients still play voices that are already on the CDN;
// new narration goes through SpeechPlugin with ttsEndpoint() and your own @cursor.js/tts endpoint.

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export function POST() {
  return Response.json(
    {
      error:
        'The hosted cursor.js TTS service has been retired. Use SpeechPlugin with ttsEndpoint() and your own endpoint: https://cursorjs.com/docs/plugins/tts',
    },
    { status: 410, headers: CORS_HEADERS },
  );
}
