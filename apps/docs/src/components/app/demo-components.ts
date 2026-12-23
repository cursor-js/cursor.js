import type { ComponentType } from 'react';
import type { DemoName } from '@/lib/demos';
import * as demos from './PluginDemos';

export const DEMO_COMPONENTS: Record<DemoName, ComponentType> = {
  'floating-wait-for-user': demos.FloatingWaitForUserDemo,
  indicator: demos.IndicatorDemo,
  logging: demos.LoggingDemo,
  outline: demos.OutlineDemo,
  particle: demos.ParticleDemo,
  prompt: demos.PromptDemo,
  ripple: demos.RippleDemo,
  say: demos.SayDemo,
  sound: demos.SoundDemo,
  speech: demos.SpeechDemo,
  spotlight: demos.SpotlightDemo,
  theme: demos.ThemeDemo,
  trail: demos.TrailDemo,
  tts: demos.TTSDemo,
  'wait-for-user': demos.WaitForUserDemo,
};
