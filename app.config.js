/**
 * Adds secrets that must not live in app.json (keys come from EAS secrets or the
 * shell at build time):
 *   GOOGLE_MAPS_ANDROID_KEY  Google Maps SDK for Android (required for Android maps)
 *   GOOGLE_MAPS_IOS_KEY      Google Maps SDK for iOS (so iPhones show Google Maps too;
 *                            without it iOS falls back to Apple Maps)
 * Restrict both keys to the app's package / bundle id in Google Cloud.
 */
module.exports = ({ config }) => {
  const mapsOptions = {};
  if (process.env.GOOGLE_MAPS_ANDROID_KEY) mapsOptions.androidGoogleMapsApiKey = process.env.GOOGLE_MAPS_ANDROID_KEY;
  if (process.env.GOOGLE_MAPS_IOS_KEY) mapsOptions.iosGoogleMapsApiKey = process.env.GOOGLE_MAPS_IOS_KEY;
  const plugins = (config.plugins ?? []).map((p) => (p === 'react-native-maps' ? ['react-native-maps', mapsOptions] : p));
  return { ...config, plugins, extra: { ...config.extra, googleMapsIos: !!process.env.GOOGLE_MAPS_IOS_KEY } };
};
