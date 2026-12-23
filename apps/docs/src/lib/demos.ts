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

/** The plugins on the home page, each with the code that turns it on. */
export const PLUGIN_BENCH: {
  demo: DemoName;
  docs: string;
  name: string;
  does: string;
  code: string;
}[] = [
  {
    demo: 'trail',
    docs: 'plugins/trail',
    name: 'Trail',
    does: 'draws a fading line behind the cursor',
    code: `cursor.use(new TrailPlugin({ color: '#3b82f6', thickness: 3 }));`,
  },
  {
    demo: 'spotlight',
    docs: 'plugins/spotlight',
    name: 'Spotlight',
    does: 'dims the page around one element',
    code: `cursor.use(new SpotlightPlugin());
cursor.spotlight('#invoice', { backdrop: true, padding: 14 });`,
  },
  {
    demo: 'wait-for-user',
    docs: 'plugins/wait-for-user',
    name: 'Wait for user',
    does: 'hands the mouse to the visitor, then goes on',
    code: `cursor.use(new WaitForUserPlugin());
cursor.waitForUser({ target: '#save', event: 'click', message: 'Your turn: press Save.' });`,
  },
  {
    demo: 'say',
    docs: 'plugins/say',
    name: 'Say',
    does: 'shows a bubble next to the cursor',
    code: `cursor.use(new SayPlugin());
cursor.hover('#export').say('Your reports are in here.');`,
  },
  {
    demo: 'tts',
    docs: 'plugins/tts',
    name: 'Voice',
    does: 'reads every line aloud, live or from recorded files',
    code: `cursor.use(new SayPlugin());
cursor.use(new SpeechPlugin({ tts: ttsStatic('/voices') }));`,
  },
  {
    demo: 'outline',
    docs: 'plugins/outline',
    name: 'Outline',
    does: 'circles and underlines things by hand',
    code: `cursor.use(new OutlinePlugin());
cursor.outlineCircle('#price').outlineUnderline('#terms');`,
  },
  {
    demo: 'prompt',
    docs: 'plugins/prompt',
    name: 'Prompt',
    does: 'asks a question and waits for the answer',
    code: `cursor.use(new PromptPlugin());
cursor.prompt('Shall I show you the reports?', { position: 'center' });`,
  },
  {
    demo: 'ripple',
    docs: 'plugins/ripple',
    name: 'Ripple',
    does: 'makes clicks visible',
    code: `cursor.use(new RipplePlugin({ color: '#3b82f680', size: 25 }));`,
  },
  {
    demo: 'theme',
    docs: 'plugins/theme',
    name: 'Theme',
    does: 'changes how the arrow, hand and text cursor look',
    code: `cursor.use(new ThemePlugin({ default: macosCursor(), pointer: macosPointer() }));`,
  },
];
