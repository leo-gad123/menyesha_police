# Desktop app (.exe installer)

The desktop build wraps the Expo **web** build in Electron and packages it as a
Windows installer with `electron-builder` and NSIS. The installer is a normal
setup wizard: the user picks the install folder, then gets Start Menu and
desktop shortcuts.

## Requirements

- Windows 10/11, Node.js 22.12 or newer.
- The citizen app environment variables must be present at build time, because
  Expo inlines them into the bundle:
  - `EXPO_PUBLIC_SUPABASE_URL`
  - `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
  - optionally `EXPO_PUBLIC_EMERGENCY_NUMBER`, `EXPO_PUBLIC_POLICE_EMERGENCY_NUMBER`

  Put them in `.env` at the repo root (it is already git-ignored) or set them in
  the shell before building.

## Commands

```powershell
# Install once
npm install

# Open the desktop app for quick checks (rebuilds the web bundle first)
npm run desktop:dev

# Produce an unpacked app for testing
npm run desktop:unpacked

# Produce the Windows install wizard (.exe)
npm run desktop:package
```

Outputs:

| Command | Output |
| --- | --- |
| `npm run desktop:unpacked` | `desktop-release\win-unpacked\MENYESHA SYSTEM.exe` |
| `npm run desktop:package` | `desktop-release\MENYESHA-SYSTEM-Setup-1.0.0.exe` |

The setup file name uses the `version` field in `package.json`.

## How it works

- `electron/main.cjs` is the desktop entry point.
- It serves the exported web build from `dist/` through a stable custom origin,
  `app://menyesha/`. A stable origin keeps the Supabase session, settings and
  local drafts after the app is restarted.
- Unknown paths fall back to `index.html`, so Expo Router deep routes work.
- Camera, image picker and browser geolocation permissions are allowed in the
  Electron session.
- External `http(s)` links open in the default browser.
- `electron-builder.yml` controls the app id, icon, NSIS pages and shortcut
  creation.
- The app icon is generated from `assets/icon.png`. For the cleanest result use
  a square PNG of at least 512 × 512 pixels.

## Installer options

The current NSIS configuration shows the install wizard rather than installing
silently:

- `oneClick: false` — user sees the wizard.
- `allowToChangeInstallationDirectory: true` — user can choose the folder.
- `createDesktopShortcut: true` and `createStartMenuShortcut: true`.
- `perMachine: false` — installs for the current user without requiring admin
  rights. Set it to `true` if you need a machine-wide install.

To also publish an MSI, add `msi` to the `win.target` list in
`electron-builder.yml`. NSIS is kept as the default because it provides the
familiar setup wizard.

## Code signing

An unsigned installer works, but Windows SmartScreen will show a warning. For
distribution inside the police network, sign it with your organisation’s code
signing certificate, for example:

```powershell
$env:CSC_LINK = "C:\path\to\certificate.pfx"
$env:CSC_KEY_PASSWORD = "password"
npm run desktop:package
```

Never commit the certificate or password.

## Desktop limitations

- **Push notifications are mobile-only.** The announcement push setup uses Expo
  push tokens and Android/iOS builds. Desktop notifications are not part of this
  build.
- Geolocation uses Chromium’s location service. Windows may ask for location
  permission the first time; if precise location is unavailable, the app falls
  back to choosing a location on the map.
- Camera access uses the desktop webcam through the browser camera API.
- There is no auto-update channel. Rebuild and redistribute the installer when
  the app changes.
