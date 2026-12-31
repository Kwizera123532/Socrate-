# VYBZ NETWORK — Production Android APK & Google Play Store Build Guide

## 1. Prerequisites
This project is configured with **Capacitor Android** (`com.vybznetwork.app`, `VYBZ NETWORK`).
Note: Because cloud web preview sandboxes do not include Java JDK / Android SDK / Gradle, final signed `.apk` and `.aab` binaries are compiled via the included **GitHub Actions workflow** (`.github/workflows/android-release.yml`) or **Android Studio** on your computer.

## 2. Generate Your Official Upload Keystore (Run Once Locally)
Keep this file **private and backed up forever** — Google Play requires the same upload key for updates:

```bash
keytool -genkey -v -keystore vybz-release.jks \
  -alias vybz-upload-key \
  -keyalg RSA -keysize 2048 -validity 10000
```

Convert it to Base64 for GitHub Actions:
- Linux / macOS: `base64 -w 0 vybz-release.jks`
- Windows PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("vybz-release.jks"))`

## 3. Add GitHub Repository Secrets
In GitHub → **Settings → Secrets and variables → Actions**, add:
- `ANDROID_KEYSTORE_BASE64` — Base64 content of `vybz-release.jks`
- `VYBZ_KEYSTORE_PASSWORD` — Keystore password
- `VYBZ_KEY_ALIAS` — `vybz-upload-key`
- `VYBZ_KEY_PASSWORD` — Key password

## 4. Build Signed APK & Play Store AAB Automatically
1. Push your repository to `main` (or open **Actions → Build VYBZ NETWORK Android APK & AAB → Run workflow**).
2. Download the compiled artifacts:
   - `VYBZ-NETWORK-release-apk` (installable Android `.apk`)
   - `VYBZ-NETWORK-playstore-aab` (Google Play Console `.aab` bundle)

## 5. Or Build Locally in Android Studio
```bash
npm install
npm run build
npx cap sync android
npx cap open android
```
Then choose **Build → Generate Signed Bundle / APK → Android App Bundle (AAB)** using your `vybz-release.jks`.

## 6. Database Migration for VYBZ Social
Run `/supabase/migrations/002_vybz_social_schema.sql` in your Supabase SQL Editor when you are ready to provision the normalized social tables with strict Row Level Security. Until then, the social platform also runs seamlessly via the server-side JSON state store on both Express and Cloudflare Worker (`vybznetwork.com`).

## 7. Security & Play Store Checklist
- `usesCleartextTraffic="false"` (HTTPS enforced)
- No private keys, `SUPABASE_SERVICE_ROLE_KEY`, or signing passwords inside the APK
- Complete Privacy Policy & Account Deletion flow available inside the app (Edit Profile → Delete account permanently)
- Official website: `https://vybznetwork.com`
