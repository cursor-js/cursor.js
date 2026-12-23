import defaultMdxComponents from 'fumadocs-ui/mdx';
import type { MDXComponents } from 'mdx/types';
import type { ComponentProps } from 'react';
import * as TabsComponents from 'fumadocs-ui/components/tabs';
import { TypeTable } from 'fumadocs-ui/components/type-table';
import {
  ThemeDemo,
  RippleDemo,
  IndicatorDemo,
  SoundDemo,
  LoggingDemo,
} from '@/components/app/PluginDemos';
import {
  CursorPlayerOverlayShowcase,
  CursorPlayerShowcase,
} from '@/components/app/CursorPlayerShowcase';
import { CursorPlayerSourceFiles } from '@/components/app/CursorPlayerSourceFiles';

export function getMDXComponents(components?: MDXComponents) {
  return {
    ...defaultMdxComponents,
    ...TabsComponents,
    TypeTable,
    ThemeDemo,
    RippleDemo,
    IndicatorDemo,
    SoundDemo,
    LoggingDemo,
    CursorPlayerShowcase,
    CursorPlayerOverlayShowcase,
    CursorPlayerSourceFiles,
    iframe: (props: ComponentProps<'iframe'>) => (
      <iframe scrolling="no" loading="lazy" {...props} />
    ),
    ...components,
  } satisfies MDXComponents;
}

declare global {
  type MDXProvidedComponents = ReturnType<typeof getMDXComponents>;
}
