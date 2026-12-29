# Hive Modded MC — Frontend Website

Official frontend platform for **Hive Modded MC**, built with Next.js App Router, Tailwind CSS v4, TypeScript, Framer Motion, and Lucide React.

## Features

- **Multilingual (KA Default / EN / RU)**: Stored in separate JSON files under `src/locales/` with `localStorage` persistence and `Noto Sans Georgian`, `Inter`, and `Press Start 2P` fonts.
- **Full Page Set**: Home (`/`), Servers (`/servers`, `/servers/[id]`), Store (`/store`), News (`/news`, `/news/[slug]`), Rules (`/rules`), FAQ (`/faq`), Player Dashboard (`/dashboard`), plus custom `loading.tsx`, `error.tsx`, and `not-found.tsx`.
- **Store & Virtual Currency**: Hive Coins (HC) at `1 GEL = 100 HC`, 6 custom ranks (`NECTAR`, `POLLEN`, `HONEY`, `AMBER`, `ROYAL`, `HIVE+`), category filtering, and sliding cart drawer with simulated checkout.
- **Simulated Auth**: Accessible login/register modal with client-side validation, Escape key support, password strength indicator, and zero password storage in `localStorage`.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Type Check & Production Build

```bash
npm run typecheck
npm run build
npm start
```

## Project Structure

- `public/images/` — Official logo and custom voxel Minecraft artwork
- `src/locales/` — `ka.json`, `en.json`, `ru.json`
- `src/data/mockData.ts` — Centralized editable mock data
- `src/context/AppContext.tsx` — Localization, auth, cart, and toast state
- `src/components/` — Modular reusable UI components
- `src/app/` — App Router pages & metadata
