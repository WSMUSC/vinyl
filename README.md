# Wax & Sleeve — Vinyl Record Collection

A warm, analog-inspired web app for cataloging, browsing, and spinning your vinyl record collection. Built with **React + Vite** and configured for one-click **GitHub Pages** hosting.

## Features

- **Crate & Catalog Views**: Browse sleeves with an interactive hover vinyl peek-out or switch to a compact catalog list.
- **Interactive Turntable Drawer**: Click any record to inspect pressing details, liner notes, Side A/B tracklists, and drop the needle on a spinning colored vinyl platter.
- **Colored Wax & Vintage Sleeve Art**: Supports classic black, translucent amber, oxblood red, bone cream, cobalt blue, and forest green vinyl—plus cover photo uploads, cover URLs, or bespoke Mid-Century sleeve art.
- **Crate & Wantlist**: Track records you own and grails you're hunting for, with one-click "Move to Crate".
- **Spin Random**: Pick a random LP from your current filter and put it straight on the turntable.
- **Search, Multi-Filter & Sort**: Filter by genre, decade, favorites, or search across artists, albums, labels, notes, and track titles.
- **Local Persistence + GitHub Sync**: Changes save automatically in `localStorage`. Export `collection.json` anytime to back up your collection or replace `public/collection.json` in your GitHub repository to publish updates.

## Local Development

```bash
npm install
npm run dev
```

## Deploying to GitHub Pages

This project includes `.github/workflows/deploy.yml` and uses `base: './'` in `vite.config.js` so it works at any GitHub Pages URL (`https://<username>.github.io/<repo-name>/`).

1. Create a new repository on GitHub and push this folder to the `main` branch.
2. On GitHub, open **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **GitHub Actions**.
4. Push to `main` (or trigger the workflow in the **Actions** tab)—your vinyl collection will be live in ~1 minute!
