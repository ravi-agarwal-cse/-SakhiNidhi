const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Register audio file extensions for standalone APK and iOS asset bundling
const audioExtensions = ['mp3', 'wav', 'm4a', 'aac', 'ogg'];
audioExtensions.forEach((ext) => {
  if (!config.resolver.assetExts.includes(ext)) {
    config.resolver.assetExts.push(ext);
  }
});

module.exports = config;
