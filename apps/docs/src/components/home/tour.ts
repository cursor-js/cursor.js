import {
  Cursor,
  PromptPlugin,
  SayPlugin,
  SoundPlugin,
  SpeechPlugin,
  ThemePlugin,
} from '@cursor.js/core';
import {
  FloatingPlugin,
  OutlinePlugin,
  SpotlightPlugin,
  TrailPlugin,
  WaitForUserPlugin,
} from '@cursor.js/plugins';
import { SITE_VOICE, SITE_VOICE_LANG, siteVoiceProviders } from '@/lib/site-voice';
import { siteCursorTheme } from './hero-script';

const subtitle = { position: 'subtitle' } as const;

/**
 * The narrated tour of the page. Its lines are recorded in public/voices under a hash of their text,
 * so a changed line has to be recorded again (see scripts/voice-recorder.ts).
 */
export function createTour({
  startPoint,
  onStart,
}: {
  startPoint: Element;
  onStart: () => void;
}): Cursor {
  let wantsToComment = false;
  let feeling: 'love' | 'hate' | null = null;
  let hasCommented = false;

  const cursor = new Cursor({ speed: 0.7, startPoint });
  cursor.use(new ThemePlugin(siteCursorTheme));
  cursor.use(
    new SoundPlugin({ volume: 0.5, clickSoundUrl: '/click.mp3', typingSoundUrl: '/typing.mp3' }),
  );
  cursor.use(new TrailPlugin({ color: '#00734F', fadeDuration: 500, thickness: 5, length: 40 }));
  cursor.use(new FloatingPlugin());
  cursor.use(new PromptPlugin());
  cursor.use(new SayPlugin());
  cursor.use(
    new SpeechPlugin({
      voiceName: 'Google US English',
      lang: SITE_VOICE_LANG,
      voice: SITE_VOICE,
      tts: siteVoiceProviders(),
    }),
  );
  cursor.use(new OutlinePlugin());
  cursor.use(new SpotlightPlugin());
  cursor.use(new WaitForUserPlugin());

  return cursor
    .wait(300)
    .do(onStart)
    .say(
      "Let's take a tour together. In this tour, I will introduce you to cursor.js, which is me.",
      subtitle,
    )
    .outlineCircle('#hero-title', { duration: 1500, loopCount: 1 })
    .wait(1000)
    .say('I can move like a human and present product demos for visitors on your site.', subtitle)
    .hover('#example-app-title')
    .say('Now I will show how a TODO app works as an example.', subtitle)
    .outlineUnderline('#example-app-title', { duration: 1200, loopCount: 1 })
    .wait(300)
    .hover('#todo-input')
    .say("Now let's add a task to our TODO list.", subtitle)
    .type('#todo-input', 'Prepare launch checklist')
    .wait(200)
    .click('#todo-add')
    .wait(1000)
    .say("Now let's mark a task we added earlier as completed.", subtitle)
    .click('#todo-check-1')
    .wait(1000)
    .say("Now let's delete a task from our TODO list.", subtitle)
    .hover('.todo-item-2')
    .outlineUnderline('.todo-item-2', { duration: 1000 })
    .wait(300)
    .hover('#todo-delete-2')
    .wait(300)
    .click('#todo-delete-2')
    .wait(1000)
    .waitForUser({
      target: '#todo-check-3',
      event: 'change',
      message: 'Now it is your turn. Mark a task as completed.',
      spotlight: true,
      backdrop: true,
      pauseEffects: true,
      speak: true,
      resumeLabel: 'Skip',
    })
    .wait(800)
    .say('Great. Everything is exactly as it should be.', subtitle)
    .hover('#example-app-title')
    .prompt('Would you like to go to Love it or Hate it and leave a comment about cursor.js?', {
      position: 'center',
      buttons: [
        { label: 'Yes', type: 'primary', onClick: () => (wantsToComment = true) },
        { label: 'No', type: 'secondary', onClick: () => (wantsToComment = false) },
      ],
    })
    .if(
      () => wantsToComment,
      (tour) =>
        tour
          .hover('#feedback-title')
          .spotlight('#feedback-choice', { backdrop: true, padding: 10, borderRadius: 12 })
          .wait(1500)
          .removeSpotlight()
          .waitForUser({
            target: '#feedback-love, #feedback-hate',
            event: 'click',
            message: 'Choose Love it or Hate it to continue.',
            spotlight: false,
            backdrop: false,
            pauseEffects: true,
            speak: true,
            resumeLabel: 'Skip',
            onResume: ({ event }) => {
              const button = event?.target instanceof Element && event.target.closest('button');
              if (button) feeling = button.id === 'feedback-love' ? 'love' : 'hate';
            },
          })
          .waitForUser({
            target: '#feedback-submit',
            event: 'click',
            message: 'Submit your feedback to finish the demo.',
            spotlight: true,
            backdrop: true,
            pauseEffects: true,
            speak: true,
            resumeLabel: 'Skip',
            onResume: ({ event }) => {
              hasCommented = Boolean(event);
            },
          }),
    )
    .if(
      () => hasCommented && feeling === 'love',
      (tour) => tour.say('We are so glad you liked it. Yayyy!', subtitle),
    )
    .if(
      () => hasCommented && feeling === 'hate',
      (tour) =>
        tour.say(
          'We are sorry you did not like it. You can be sure we will take your feedback seriously.',
          subtitle,
        ),
    )
    .wait(800)
    .say('The demo has ended here. You can explore the rest of the site to learn more.', {
      ...subtitle,
      // The cursor goes away when the tour ends, which would cut this line off.
      waitUntilFinished: true,
    });
}
