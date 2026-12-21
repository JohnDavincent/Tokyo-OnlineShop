export default {
  name: 'Tokyo GO!',
  slug: 'tokyo-go',
  version: '1.0.0',
  platforms: ['android'],
  scheme: 'tokyogo',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  android: {
    package: 'com.tokyogo.shop',
    adaptiveIcon: {
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundColor: '#075238',
    },
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    ['expo-image-picker', { microphonePermission: false, cameraPermission: false }],
    ['expo-build-properties', { android: { usesCleartextTraffic: process.env.TOKYOGO_LOCAL_ANDROID === '1' } }],
  ],
};
