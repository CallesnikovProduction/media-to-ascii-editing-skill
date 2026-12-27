import {Config} from '@remotion/cli/config';

Config.overrideBundlerConfig((configuration) => ({
  ...configuration,
  resolve: {
    ...configuration.resolve,
    extensionAlias: {
      ...configuration.resolve?.extensionAlias,
      '.js': ['.js', '.ts', '.tsx'],
    },
  },
}));
