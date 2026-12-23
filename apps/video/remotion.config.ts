import { Config } from '@remotion/cli/config';

// Studio does not serve files from pnpm's hidden folder, so the font goes into the bundle.
Config.overrideWebpackConfig((config) => ({
  ...config,
  module: {
    ...config.module,
    rules: [...(config.module?.rules ?? []), { test: /\.woff2$/, type: 'asset/inline' }],
  },
}));
