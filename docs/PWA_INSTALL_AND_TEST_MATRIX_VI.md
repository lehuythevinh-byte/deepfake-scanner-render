# PWA and browser-extension release checklist

## What CI can verify
- Manifest JSON parses and declares real 192×192 and 512×512 PNG icons.
- PNG file signatures and dimensions match the manifest.
- The iOS home-screen icon link points to a dedicated 180×180 PNG.
- The service worker caches the icons as public static resources, while excluding API and authenticated requests.
- The browser extension remains Manifest V3 and requests only `activeTab` and `contextMenus`; no host-wide access or content scripts.

## Manual device acceptance matrix

| Platform | Test | Expected result | Evidence required |
|---|---|---|---|
| Desktop Chrome | Install from address bar / install prompt | Standalone app launches; correct icon and name | Screenshot of install + launched app |
| Desktop Edge | Install this site as an app | Standalone app launches; update prompt works | Screenshot and browser version |
| Android Chrome | Install / Add to Home screen | Correct icon, standalone launch, responsive UI | Physical device and OS/browser version |
| Android Chrome | Airplane mode, open app | Offline explanation appears; no previous scan result is exposed | Physical device screenshot |
| iPhone/iPad Safari | Share → Add to Home Screen | Correct home-screen icon and standalone launch | Physical device and iOS version |
| iPhone/iPad Safari | Airplane mode, open app | Offline explanation appears; no prior scan result is shown | Physical device screenshot |
| Chrome / Edge extension | Load unpacked, inspect permissions, use popup and context menu | Only user-selected URL is passed to scanner; no automatic scan | Browser version, permission screen, test result |

## Release boundary
CI checks are automated regression tests, not a substitute for hands-on mobile testing. Do not mark Android/iOS PWA acceptance or Chrome Web Store / Edge Add-ons publication as complete without the corresponding device or publisher evidence. Extension store submission also needs the publisher's privacy-policy URL and completed store account onboarding.
