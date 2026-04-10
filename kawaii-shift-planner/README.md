# Kawaii Shift Planner

A cute, mobile-first React + Vite + PWA app for:

- parsing schedule paragraphs into shifts
- tracking daily, weekly, monthly, and yearly work time
- tracking break time
- calculating pay, overtime, weekend and holiday multipliers
- checking in tasks and building streaks
- changing themes and wallpapers
- exporting CSV and JSON backups
- installing to the phone home screen like an app

## Tech stack

- React
- Vite
- vite-plugin-pwa
- Recharts
- lucide-react
- Netlify-ready SPA deployment

## Local development

```bash
npm install
npm run dev
```

## Production build

```bash
npm install
npm run build
npm run preview
```

## GitHub upload

```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin YOUR_GITHUB_REPO_URL
git push -u origin main
```

## Netlify deployment

### Option 1: Connect GitHub repo

1. Push this project to GitHub.
2. Log in to Netlify.
3. Click **Add new site** → **Import an existing project**.
4. Choose your GitHub repo.
5. Netlify should detect the settings automatically:
   - Build command: `npm run build`
   - Publish directory: `dist`
6. Click **Deploy site**.

### Option 2: Manual deploy

```bash
npm install
npm run build
```

Then drag the generated `dist` folder into Netlify.

## Install on phone

### Android Chrome

1. Open the deployed Netlify URL in Chrome.
2. If Chrome shows an **Install** prompt, tap it.
3. If not, tap the browser menu and choose **Add to Home screen** or **Install app**.
4. Open it from your home screen.

### iPhone Safari

1. Open the deployed URL in Safari.
2. Tap the share button.
3. Choose **Add to Home Screen**.
4. Launch it from the home screen.

## Notes

- Data is stored in browser local storage by default.
- Use the built-in JSON backup/import buttons to move data between devices.
- The PWA service worker provides installability and offline caching for built assets.
- Unsplash wallpaper images are runtime cached when available.

## Recommended next upgrades

- cloud sync via Supabase or Firebase
- biometric lock / PIN lock
- richer NLP schedule parsing
- PDF summary export
- push notifications
- recurring shift templates
