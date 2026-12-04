// Configuration dynamique : complète app.json avec les clés lues dans .env.
// - GOOGLE_MAPS_API_KEY : clé Google Maps (obligatoire pour une version installable)
// - EXPO_PUBLIC_AUTH_MODE=firebase : ajoute Firebase (connexion par SMS) au build

const useFirebase = process.env.EXPO_PUBLIC_AUTH_MODE === 'firebase';

// La version démo s'installe à côté de la version bêta (nom et identifiant différents).
const demo = process.env.EXPO_PUBLIC_DEMO === '1';

module.exports = ({ config }) => ({
  ...config,
  name: demo ? `${config.name} (démo)` : config.name,
  android: {
    ...config.android,
    package: demo ? `${config.android.package}.demo` : config.android.package,
    ...(useFirebase && { googleServicesFile: './google-services.json' }),
  },
  ios: {
    ...config.ios,
    bundleIdentifier: demo ? `${config.ios.bundleIdentifier}.demo` : config.ios.bundleIdentifier,
    ...(useFirebase && { googleServicesFile: './GoogleService-Info.plist' }),
  },
  plugins: [
    ...(config.plugins || []),
    [
      'react-native-maps',
      {
        androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY,
        iosGoogleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY,
      },
    ],
    ...(useFirebase
      ? [
          '@react-native-firebase/app',
          '@react-native-firebase/auth',
          ['expo-build-properties', { ios: { useFrameworks: 'static' } }],
        ]
      : []),
  ],
});
