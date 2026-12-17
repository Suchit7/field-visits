const { getDefaultConfig } = require('expo/metro-config');
const fs = require('node:fs');
const path = require('node:path');

const config = getDefaultConfig(__dirname);
const fonts = path.join(__dirname, 'node_modules/@expo-google-fonts/material-symbols');
const regular = path.join(fonts, '400Regular/MaterialSymbols_400Regular.ttf');
const thin = path.join(fonts, '100Thin/MaterialSymbols_100Thin.ttf');

// Expo Router imports Material Symbols even when no icons are rendered.
if (!fs.existsSync(regular) && fs.existsSync(thin)) {
  const resolve = config.resolver.resolveRequest;
  config.resolver.resolveRequest = (context, name, platform) => {
    if (name === './MaterialSymbols_400Regular.ttf' &&
        path.dirname(context.originModulePath) === path.dirname(regular)) {
      return context.resolveRequest(context, thin, platform);
    }
    return (resolve || context.resolveRequest)(context, name, platform);
  };
}
// Metro runs its runtime before the app entry, which already imports expo-asset.
const beforeMain = config.serializer.getModulesRunBeforeMainModule;
config.serializer.getModulesRunBeforeMainModule = (...args) => {
  const modules = beforeMain(...args);
  const runtime = modules.findIndex(file => file.includes('@expo/metro-runtime/'));
  if (runtime >= 0) modules.splice(runtime, 0, path.resolve(__dirname, 'src/bootstrap.android.js'));
  return modules;
};
module.exports = config;
