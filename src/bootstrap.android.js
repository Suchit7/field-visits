// Expo's Android bridge can start before the React instance is active.
// Request native installation early, leaving Expo's own check as a retry.
if (!globalThis.expo) {
  const { TurboModuleRegistry } = require('react-native');
  try {
    TurboModuleRegistry.get('ExpoModulesCore')?.installModules();
  } catch (error) {
    console.warn('Early Expo initialization failed. Retrying during startup.', error);
  }
}
