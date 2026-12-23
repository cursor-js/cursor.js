/** The demo pages at `/demos/<name>`. The docs show them in frames. */
export const DEMO_NAMES = [
  'floating-wait-for-user',
  'indicator',
  'logging',
  'outline',
  'particle',
  'prompt',
  'ripple',
  'say',
  'sound',
  'speech',
  'spotlight',
  'theme',
  'trail',
  'tts',
  'wait-for-user',
] as const;

export type DemoName = (typeof DEMO_NAMES)[number];
