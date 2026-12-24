# Gervi's Tree — Hang a Wish

A pixel-art 3D Christmas tree in the spirit of *Deco My Tree*. Friends spin the tree,
hang a ball or leave a gift with a sealed message, and everything opens on unlock day.

**100% free stack:** Next.js 15 + Three.js on Vercel Hobby, Neon Postgres (free tier),
uploads stored as tiny 48×48 pixel stickers inline in the database. No paid services.

## Flow

1. **Loading screen** — Santa's sleigh loops over a pixel Philippines map with a parol,
   twinkling cities, and a chunky progress bar (min 2.8s, `Skip >>` after load).
2. **Welcome swirl** — the tree spins fast under a "Welcome to Gervi's Tree" banner.
3. **Main tree** — slow orbit, tap any ball/gift to read (or peek at a sealed one),
   `+ BALL` / `+ GIFT` to add yours with colors, patterns, and a pixelated sticker.

## Features

- Voxel pine with twinkling lights, star topper (tap it), snowfall, night sky —
  all crisp via `RenderPixelatedPass` (PX3/PX4/PX6 toggle in the HUD).
- **Sealed wishes:** messages never leave the server before `NEXT_PUBLIC_UNLOCK_DATE`.
  Names stay visible unless the sender hides theirs ("Secret Santa").
- **Owner mode:** key icon → `OWNER_ADMIN_PIN` (HTTP-only cookie) → preview sealed
  wishes, see hidden names, delete spam straight from the tree.
- **Share Story:** one tap captures the WebGL canvas onto a 9:16 holiday card and
  opens the mobile share sheet (falls back to PNG download).
- Free bot protection: honeypot + optional Cloudflare Turnstile (bypassed when unset).
- Asset-free 8-bit chimes (WebAudio), milestone fanfares at 10/25/50/100/200 wishes.
- Mobile-first: touch orbit + pinch zoom, big pixel buttons, DPR capped for perf.

## Local dev

```bash
npm install
cp .env.example .env   # optional: without DATABASE_URL a temp in-memory store is used
npm run dev            # http://localhost:3000
```

To use a real database locally, create a free Neon project and set `DATABASE_URL`.
Tables are created automatically on first request (`ensureSchema` in `lib/db.ts`),
so no migration step is needed. `drizzle-kit push` / `studio` also work.

## Deploy (Vercel + Neon, free)

1. Create a Neon project (neon.tech) and copy the pooled connection string.
2. Push this repo to GitHub, then **Add New Project** in Vercel.
3. Set env vars in Vercel:
   - `DATABASE_URL` — Neon pooled URL (required for shared wishes)
   - `NEXT_PUBLIC_UNLOCK_DATE` — e.g. `2026-12-25T00:00:00+08:00` (blank = open now)
   - `OWNER_ADMIN_PIN` — long random PIN for owner mode
   - `NEXT_PUBLIC_SITE_URL` — your `https://…vercel.app` URL (story cards)
   - `NEXT_PUBLIC_TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY` — optional
4. Deploy. First visit creates the `decorations` table by itself.

## Scripts

- `npm run dev` / `build` / `start` — standard Next.js
- `npm run typecheck` — `tsc --noEmit`
- `npm run db:push` / `db:studio` — Drizzle schema push / browse (needs `DATABASE_URL`)

## Tech

Next.js 15 (App Router) · TypeScript · Tailwind v4 · three + React Three Fiber +
drei (`RenderPixelatedPass`) · Drizzle ORM + Neon serverless Postgres · Zod ·
Press Start 2P + VT323 via `next/font`.
