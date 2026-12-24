// Builds the app's screens from ../mobile into ./app. Run `npm ci` in ../mobile first.
const { execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const out = path.join(__dirname, 'app');
fs.rmSync(out, { recursive: true, force: true });
execSync(`npx expo export --platform web --output-dir "${out}"`, {
  cwd: path.join(__dirname, '..', 'mobile'),
  stdio: 'inherit',
  // main.js answers app://kavach/api and passes it on to the site.
  env: { ...process.env, EXPO_NO_TELEMETRY: '1', EXPO_PUBLIC_API_URL: 'app://kavach/api', EXPO_PUBLIC_SITE_URL: require('./package.json').siteUrl },
});
