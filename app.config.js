const appJson = require("./app.json");

const mapsKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;

function pluginName(plugin) {
  return Array.isArray(plugin) ? plugin[0] : plugin;
}

function withGoogleMaps(expo) {
  const plugins = (expo.plugins ?? []).filter((plugin) => pluginName(plugin) !== "react-native-maps");
  if (!mapsKey) {
    return { ...expo, plugins };
  }

  return {
    ...expo,
    ios: {
      ...expo.ios,
      config: {
        ...(expo.ios.config ?? {}),
        googleMapsApiKey: mapsKey,
      },
    },
    android: {
      ...expo.android,
      config: {
        ...(expo.android.config ?? {}),
        googleMaps: {
          apiKey: mapsKey,
        },
      },
    },
    // The maps plugin deletes the Android key unless it is passed here.
    plugins: [
      ...plugins,
      [
        "react-native-maps",
        {
          androidGoogleMapsApiKey: mapsKey,
          iosGoogleMapsApiKey: mapsKey,
        },
      ],
    ],
  };
}

module.exports = {
  expo: withGoogleMaps(appJson.expo),
};
