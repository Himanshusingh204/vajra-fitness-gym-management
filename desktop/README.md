# Kavach Fitness for Windows

A window around the live website. It has no login, data or plan checks of its own: people sign in with their website account, and the server decides what their gym's subscription opens. Website updates reach the app without a new release.

```bash
cd desktop
npm install
npm start                                      # opens the live site
KAVACH_URL=http://localhost:5173 npm start     # opens a local site
npm test
npm run dist                                   # dist/Kavach-Fitness-Setup.exe
```

The site address is `siteUrl` in `package.json`. Change it and publish a new release if the site moves to its own domain.

## Publishing

1. Raise `version` in `package.json`.
2. Push a tag such as `desktop-v1.0.0`. The Desktop workflow builds the installer and attaches it to a GitHub release.
3. The first time only, set `VITE_DESKTOP_DOWNLOAD_URL` in Vercel to `https://github.com/Himanshusingh204/vajra-fitness-gym-management/releases/latest/download/Kavach-Fitness-Setup.exe` and redeploy. The button on `/download` then appears.

The installer is not code-signed, so Windows SmartScreen warns on first run. A code-signing certificate removes that.
