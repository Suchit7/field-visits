const { getDefaultConfig } = require('expo/metro-config');
const fs = require('node:fs');
const path = require('node:path');

const config = getDefaultConfig(__dirname);
const fonts = path.join(
  __dirname,
  'node_modules/@expo-google-fonts/material-symbols'
);
const regular = path.join(fonts, '400Regular/MaterialSymbols_400Regular.ttf');
const thin = path.join(fonts, '100Thin/MaterialSymbols_100Thin.ttf');

// Android bundling fails with "Unable to resolve ./MaterialSymbols_400Regular.ttf"
// in the incomplete font package. Use Thin only while Regular is missing.
if (!fs.existsSync(regular) && fs.existsSync(thin)) {
  const resolve = config.resolver.resolveRequest;
  config.resolver.resolveRequest = (context, name, platform) => {
    if (
      name === './MaterialSymbols_400Regular.ttf' &&
      path.dirname(context.originModulePath) === path.dirname(regular)
    ) {
      return context.resolveRequest(context, thin, platform);
    }
    return (resolve || context.resolveRequest)(context, name, platform);
  };
}
module.exports = config;
