# Kavach Fitness for Windows

A desktop app for a person's own daily work. It has its own screens and doesn't show the website; the two share the login, the data and the plan rules through the same API.

| | Website | Windows app |
| --- | --- | --- |
| For | Everyone, including visitors | People who already have an account |
| Opens on | Public pages | Your own work, still signed in |
| Does | Sign up a gym, buy plans, full management, platform admin | Check-ins, members, fees, enquiries, bookings, messages, shop, supplier orders, profit and loss, expenses, reports; or your plan, workouts, classes and progress |
| Only here | Payments, gym site, settings | Tray icon, Windows alerts, Ctrl+Shift+K quick check-in, Ctrl+1 to Ctrl+9, My tasks with reminders, start with Windows, works without internet |

## How it works

- `build-screens.js` exports the screens from `../mobile` into `app/` (not committed). A wide window gets a sidebar instead of bottom tabs.
- `main.js` serves them at `app://kavach` and passes `/api` calls to the site, so the server needs no extra allowed origin.
- `preload.js` is the only bridge to Windows. In the screens it is `mobile/src/lib/desktop.ts`.
- Sign-in, theme and tasks are kept in one file encrypted for the Windows user. Tasks never leave the computer.
- Without internet it shows the last saved screens, and keeps check-ins and expenses until they can be sent (docs, "Working Offline").
- Live updates come over a WebSocket from the always-on server.
- Closing the window keeps the app near the clock so alerts keep coming. Quit from that icon.

## Working on it

```bash
cd mobile && npm install
cd ../desktop && npm install
npm run screens                                # after any change in ../mobile
npm start                                      # uses the live site's data
KAVACH_URL=http://localhost:5000 npm start     # uses a local API
npm test
npm run dist                                   # dist/Kavach-Fitness-Setup.exe
```

The site address is `siteUrl` in `package.json`. Change it and publish a new release if the site moves to its own domain.

## Publishing

1. Raise `version` in `package.json`.
2. Push a tag such as `desktop-v2.0.0`. The Desktop workflow builds the installer and replaces the file in the `apps` release on GitHub. `/download` always links to that file.

Installed copies don't update themselves; "Get the latest version" in the tray menu opens the download page.

The installer is not code-signed, so Windows SmartScreen warns on first run. A code-signing certificate removes that.
