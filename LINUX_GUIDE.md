# Linux Guide

## Prerequisites

- Linux x64 desktop with WebKitGTK (preinstalled on most desktop distributions).

## Installation & Running

### Debian / Ubuntu (`.deb` Installer — Recommended)

Includes the app launcher entry, `wifi-share` CLI command, and dock/taskbar icon:

1. Download `wifi-share_<version>_amd64.deb` (e.g. `wifi-share_3.1.0_amd64.deb`) from [GitHub Releases](https://github.com/iamvishalkr/wifi-share/releases/).
2. Install it:
   ```bash
   sudo apt install ./wifi-share_3.1.0_amd64.deb
   ```
3. Launch **Wifi Share** from your application menu, or run `wifi-share` in a terminal.

To uninstall later:
```bash
sudo apt remove wifi-share
```

### Other Distros (Portable `.tar.gz`)

1. Download `wifi-share-linux-x64.tar.gz` from [GitHub Releases](https://github.com/iamvishalkr/wifi-share/releases/).
2. Extract the archive:
   ```bash
   tar -xzf wifi-share-linux-x64.tar.gz
   ```
3. Open the extracted `Linux x64` folder and run:
   ```bash
   ./wifi-share
   ```

## Firewall Setup (One-Time)

Wifi Share binds to a random port in `45700–45799` (falling back to any free port if all are busy). If your Linux firewall is active, allow that port range so devices on your local Wi-Fi can connect.

### Quick Setup (All Interfaces)

- **Ubuntu / Debian (`ufw`):**
  ```bash
  sudo ufw allow 45700:45799/tcp
  ```
- **Fedora / RHEL (`firewalld`):**
  ```bash
  sudo firewall-cmd --add-port=45700-45799/tcp --permanent && sudo firewall-cmd --reload
  ```

### Stricter Setup (Local LAN / Private IPv4 Only)

If you want to restrict ports `45700–45799` to **only** local/private networks instead of allowing all interfaces:

- **Specific home Wi-Fi subnet (`ufw`):** Replace `192.168.1.0/24` with your router's subnet (check with `ip -4 addr`):
  ```bash
  sudo ufw allow from 192.168.1.0/24 to any port 45700:45799 proto tcp
  ```
- **All private Wi-Fi & hotspot subnets (`ufw`):** Allows only standard private RFC 1918 IPv4 ranges (home routers and mobile hotspots) while blocking public IPs:
  ```bash
  sudo ufw allow from 192.168.0.0/16 to any port 45700:45799 proto tcp
  sudo ufw allow from 10.0.0.0/8 to any port 45700:45799 proto tcp
  sudo ufw allow from 172.16.0.0/12 to any port 45700:45799 proto tcp
  ```
- **Home zone only (`firewalld`):** Allows `45700–45799/tcp` only when your Wi-Fi connection is assigned to the `home` zone in NetworkManager:
  ```bash
  sudo firewall-cmd --zone=home --add-port=45700-45799/tcp --permanent && sudo firewall-cmd --reload
  ```

> **Note:** If you previously ran the broader `sudo ufw allow 45700:45799/tcp` rule, remove it first with `sudo ufw delete allow 45700:45799/tcp` so the stricter rules take effect.
