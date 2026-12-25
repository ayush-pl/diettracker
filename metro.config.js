// Web support for expo-sqlite: https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/#web-setup
// The web build is used for automated testing (see .claude/agents/app-tester.md); phones don't need any of this.
const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

config.resolver.assetExts.push('wasm');

// SharedArrayBuffer (used by the SQLite worker) needs cross-origin isolation
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  middleware(req, res, next);
};

module.exports = config;
