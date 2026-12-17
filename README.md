<p align="center">
  <img src="public/icon.png" width="100px" height="100px" alt="Wifi Share icon">
</p>

<div align="center">
  <h1>Wifi Share</h1>
</div>
<p align="center">Transfer files and messages over your local Wi-Fi network without internet.</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-v3.1.0-blue" alt="version">
  <img src="https://img.shields.io/badge/Bun-1.x+-black?logo=bun" alt="Bun">
  <img src="https://img.shields.io/badge/platform-Windows%20x64%20%7C%20Linux-0078D6?logo=linux" alt="platform">
  <a href="https://opensource.org/licenses/"><img src="https://img.shields.io/badge/License-GPL%20v3-green.svg" alt="license"></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React%2019-black?logo=react" alt="React">
  <img src="https://img.shields.io/badge/TypeScript-black?logo=typescript" alt="TypeScript">
  <img src="https://img.shields.io/badge/Vite-black?logo=vite" alt="Vite">
  <img src="https://img.shields.io/badge/Bun-black?logo=bun" alt="Bun">
  <img src="https://img.shields.io/badge/Buntralino-Neutralinojs-black" alt="Buntralino and Neutralinojs">
  <img src="https://img.shields.io/badge/Tailwind%20CSS%20v4-black?logo=tailwindcss" alt="Tailwind CSS">
  <img src="https://img.shields.io/badge/Zustand-black" alt="Zustand">
</p>

<br />

## Features

- 🚀 **Zero-Internet Transfer:** Share files and messages over local Wi-Fi or mobile hotspot.
- ⚡ **Streaming File Transfers:** Upload and download files up to **1 GB each** (up to **10 files** at once) with drag-and-drop and live progress tracking.
- 📱 **No Mobile App Needed:** Scan the built-in QR code or open the LAN URL in any phone/desktop browser.
- 💬 **Real-Time Sync:** Live message syncing and connected device list over native WebSockets.
- 🖥️ **Clean Native Desktop Window:** Powered by Neutralinojs + Buntralino with light/dark theme persistence and multi-adapter network selection.
- 🧹 **Automatic Cleanup:** Uploaded files are streamed to the OS temp directory and cleared automatically on startup and exit.
- 🏷️ **Free & Open Source**

## Prerequisites

- **Portable Release (Windows):** Windows 10+ 64-bit (uses the built-in Microsoft Edge WebView2 runtime).
- **Portable Release (Linux):** Linux x64 desktop with WebKitGTK (preinstalled on most desktop distros).
- **Development:** [Bun](https://bun.sh/) installed on your machine.

## Download

The releases bundle the compiled Bun server, embedded mobile web client, and Neutralino desktop shell into a portable package.

| Platform | Download | Description |
|---|---|---|
| Windows 10+ 64-bit | [GitHub Releases](https://github.com/iamvishalkr/wifi-share/releases/) | Portable `.zip` |
| Linux (Debian / Ubuntu) | [GitHub Releases](https://github.com/iamvishalkr/wifi-share/releases/) | `.deb` installer (includes app menu & dock icon) |
| Linux (Other Distros) | [GitHub Releases](https://github.com/iamvishalkr/wifi-share/releases/) | Portable `.tar.gz` |

## How to Use (Portable Build)

### Windows
- Download and extract the release `.zip`.
- Run `wifi-share.exe` to start the application.

### Linux
- **Debian / Ubuntu (`.deb`):** `sudo apt install ./wifi-share_3.1.0_amd64.deb`, then launch **Wifi Share** from your app menu or run `wifi-share`.
- **Other Distros (`.tar.gz`):** Extract `wifi-share-linux-x64.tar.gz` and run `./wifi-share` inside the `Linux x64` folder.
- See the [Linux Guide](./LINUX_GUIDE.md) for full instructions and one-time firewall rules (`45700–45799/tcp`).

## The Problem

Most of the time we want to transfer messages or links from a phone to a PC (or the other way around), and end up using internet-based chat apps like WhatsApp, or plugging in USB cables for file transfers.

Wifi Share solves this locally over your Wi-Fi network without internet:

- A native **Bun** HTTP + WebSocket server hosts the LAN endpoints, streams file uploads/downloads directly to disk, and syncs state across all connected devices in real time.
- **Buntralino** + **Neutralinojs** wraps the React UI in a lightweight desktop window while embedding the compiled frontend inside `wifi-share.exe` so mobile browsers get the exact same UI over LAN.

## Usage

1. Connect your PC and phone/devices to the same Wi-Fi network or hotspot.
2. Open **Wifi Share**. The local LAN server starts automatically on an available port and detects your IPv4 address.
3. On your phone or another device, scan the QR code or enter the displayed `http://<ip>:<port>` URL in a browser.
4. Use **Messages** to sync text/links in real time or **Files** to send and download files across devices.

#### Note:

- On **Windows**, allow access through Windows Firewall when prompted so other devices on the network can reach the server. On **Linux**, see the firewall setup in the [Linux Guide](./LINUX_GUIDE.md).
- File and message transfers happen over `http` on your local network. Use this only on a `private` or `trusted` Wi-Fi network (such as home).

### Screenshots

<img src="screenshots/w1.png" height="400px" alt="Wifi Share desktop view">

<img src="screenshots/w2.png" height="400px" alt="Wifi Share files view">

## Development & Build

### Tech Stack

- **Runtime & LAN Server:** [Bun](https://bun.sh/) (`Bun.serve()` HTTP + native WebSockets)
- **Desktop Framework:** [Buntralino](https://buntralino.github.io/) + [Neutralinojs](https://neutralino.js.org/)
- **Frontend:** [React 19](https://react.dev/), TypeScript, [Vite](https://vite.dev/), [Tailwind CSS v4](https://tailwindcss.com/), [Zustand](https://zustand.docs.pm/), [React Router](https://reactrouter.com/), [Lucide Icons](https://lucide.dev/), `react-qr-code`
- **Linter:** [Oxlint](https://oxc.rs/)

### Instructions

Install dependencies:

```bash
bun install
```

Start the development server (runs Vite + Buntralino window, with LAN proxy for mobile testing):

```bash
bun run dev
```

Build for production:

```bash
bun run build
```

### Project Structure & Build Pipeline

- `src/` — Shared React + Tailwind frontend (`pages/`, `components/`, `zustand/`, `lib/`), served in the Neutralino window and embedded for phone browsers.
- `src/bun/` — Bun backend (`index.ts`, `lanServer.ts`, `network.ts`, `uploads.ts`, `settings.ts`).
- Running `bun run build` builds the frontend into `./app/`, embeds those assets into `src/bun/embeddedClient.ts`, builds Neutralino resources, and outputs the standalone bundle for your host OS (`build/Windows x64/` on Windows; `build/Linux x64/`, `build/wifi-share-linux-x64.tar.gz`, and `build/wifi-share_<version>_<arch>.deb` on Linux).

## Contributing

Contributions are always welcome!

## License

[GPL](./LICENSE) © iamvkr
