# Deployment Guide — Velocity X: Ultimate Racing

## Overview
**Velocity X — Ultimate Racing** is a 100% client-side static web application + Progressive Web App (PWA). It requires **no backend server, database, paid APIs, or secret keys**.

- **Live Production URL**: https://velocity-x-racing.netlify.app
- **GitHub Repository**: https://github.com/ToufiqLarvox/velocity-x-racing
- **v1.0.0 Release**: https://github.com/ToufiqLarvox/velocity-x-racing/releases/tag/v1.0.0
- **Build command**: `npm run build`
- **Publish directory**: `dist`

---

## 1. Local Release Verification
Before deploying, verify TypeScript, unit tests, production build, and preview locally:

```bash
npm install
npm run typecheck
npm test
npm run build
npm run preview
```

---

## 2. Netlify Static Hosting (Recommended)
This repository includes a preconfigured [`netlify.toml`](./netlify.toml):
- Sets build command to `npm run build` and publish directory to `dist`.
- Configures `Cache-Control: public, max-age=0, must-revalidate` on `/index.html`, `/sw.js`, `/registerSW.js`, and `/manifest.webmanifest` so PWA updates apply promptly without stale Service Worker caches.
- Configures `Cache-Control: public, max-age=31536000, immutable` on hashed `/assets/*` bundles.
- Applies security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`).

### Live Netlify Deployment Status
- **Site Name**: `velocity-x-racing` (`id: 2034a4ca-b427-475a-9a0a-ddaeab10bb8c`)
- **Production URL**: https://velocity-x-racing.netlify.app
- **Admin Dashboard**: https://app.netlify.com/projects/velocity-x-racing
- **Continuous GitHub Deployment Note**: Direct CLI production deploys (`netlify deploy --prod --dir=dist`) are live and configured via `netlify.toml`. To enable automatic Git-push deploys from `ToufiqLarvox/velocity-x-racing`, link the GitHub repository in **Netlify Site Configuration → Build & deploy → Link repository** (requires authorizing Netlify's GitHub App in the browser).

### Deploy via Netlify Git Integration (Optional Auto-Builds)
1. Push your local Git repository to GitHub (after creating a repository under your account).
2. In Netlify, click **Add new site → Import an existing project** and select the GitHub repository.
3. Netlify automatically reads `netlify.toml` (`npm run build` → `dist`).
4. Click **Deploy site**. Netlify provisions HTTPS automatically, enabling PWA installation and offline caching.

### Deploy via Netlify CLI (Manual)
```bash
npm run build
npx netlify-cli deploy --prod --dir=dist
```

---

## 3. GitHub Repository & GitHub Pages (Optional Alternative)
GitHub CLI (`gh`) can be used once you are ready to publish:

```bash
gh repo create velocity-x-racing --public --source=. --remote=origin --push
```

To deploy to GitHub Pages, upload the contents of `dist/` from `npm run build` using a GitHub Actions workflow (`actions/upload-pages-artifact` + `actions/deploy-pages`). Because `vite.config.ts` uses `base: './'`, relative asset paths work seamlessly under subpaths (`/velocity-x-racing/`) as well as custom root domains.

---

## 4. Capacitor Android APK Packaging (Future Mobile Release)
[`capacitor.config.json`](./capacitor.config.json) is preconfigured (`webDir: "dist"`, `androidScheme: "https"`). To generate an Android Studio project:

```bash
npm install @capacitor/core @capacitor/android
npx cap add android
npm run build
npx cap sync android
npx cap open android
```
