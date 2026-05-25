export { TrailPlugin, type TrailPluginOptions } from './TrailPlugin';
export { GeminiTTSPlugin, type GeminiTTSMode, type GeminiTTSOptions } from './GeminiTTSPlugin';
export { ParticlePlugin, type ParticlePluginOptions } from './ParticlePlugin';
export { OutlinePlugin, type OutlinePluginOptions } from './OutlinePlugin';
export { SpotlightPlugin, type SpotlightOptions } from './SpotlightPlugin';
export {
  FloatingPlugin,
  createFloatingPromptPositioner,
  createFloatingSayPositioner,
  createFloatingWaitForUserPositioner,
  type FloatingPluginOptions,
  type FloatingPositionerOptions,
} from './FloatingPlugin';
export {
  WaitForUserPlugin,
  type WaitForUserContext,
  type WaitForUserEvent,
  type WaitForUserOptions,
  type WaitForUserPosition,
  type WaitForUserPluginOptions,
  type WaitForUserPositioner,
  type WaitForUserPositionerContext,
  type WaitForUserReason,
  type WaitForUserResult,
} from './WaitForUserPlugin';
