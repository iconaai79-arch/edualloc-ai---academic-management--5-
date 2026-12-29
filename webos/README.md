# EduAI Smart TV — LG webOS (`.ipk`) Guide

## Prerequisites (one-time)
1. Install LG's official webOS CLI:
   ```bash
   npm install -g @webos-tools/cli
   ```
2. On your LG TV, install **Developer Mode** from the LG Content Store, sign in with a free LG Developer account, and turn **Dev Mode Status: ON** + **Key Server: ON**.

## Build `.ipk`
```bash
npm run build:webos
```
This builds `dist-tv/` (with `es2018` target for broad webOS Chromium compatibility) and packages `webos/dist/com.eduai.tv_1.0.0_all.ipk`.

## Register & Install on LG TV
```bash
ares-setup-device            # Add TV IP, port 9922, user "prisoner"
ares-novacom --device <NAME> --getkey
ares-install --device <NAME> webos/dist/com.eduai.tv_1.0.0_all.ipk
ares-launch  --device <NAME> com.eduai.tv
```

## LG Magic Remote Shortcuts
- **Left / Right Arrow**: Previous / Next slide
- **OK / Enter** or **Blue button (`406`)**: Open Settings menu
- **Green button (`404`)**: Pause / Resume auto-rotation
- **Red button (`403`)**: Force refresh live feed
- **Back (`461`)**: Close menu

## Production Store Listing
Replace `icon.png` (80×80 PNG) and `largeIcon.png` (130×130 PNG) with exact pixel dimensions before uploading to the LG Seller Lounge (`https://seller.lgappstv.com`).
