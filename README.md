# 🚀 Personal Dashboard — 8-Month Coding Roadmap (Jan–Aug 2027)

An interactive, 120fps animated placement & coding preparation command center built with **React 19**, **TypeScript**, **Vite**, **Tailwind CSS v4**, **Motion**, **Supabase (PKCE + Force-RLS)**, and **PWA Mobile Notifications**.

## Features

- **120fps Visual Engine**: Continuous delta-time HTML5 `<canvas>` particle constellation with shooting meteor streaks, click-ripples, cursor spotlight cards (`SpotlightCard`), `FlipDigit` live countdown to **August 31, 2027**, scroll progress ribbon, and `layoutId` sliding view pills.
- **8 Linked Trackers**:
  1. **Monthly Plan (Jan–Aug 2027)** — Auto-computed Session & DSA Target progress bars + Archived Months toggle.
  2. **Session Tracker** — Table, Board (by Status), By Month, Calendar, Today, and Overdue views + built-in **Deep Focus Pomodoro Timer** + 15-min auto Reminder Date.
  3. **DSA Problem Tracker** — By Topic, By Difficulty Board, Needs Revision, and Revisit Today views.
  4. **Project Tracker** — Interactive completion slider, stack tags, `Days Until Deadline`, and 1-click Resume Bullet copy.
  5. **Application Tracker** — Status pipeline board (`Applied` → `OA Scheduled` → `Interview` → `Offer` → `Rejected` → `Ghosted`) + Follow Up This Week + auto `+7d` reminder date.
  6. **CS Fundamentals Tracker** — DBMS, OS, Computer Networks, OOP, and System Design.
  7. **Mock Interview Tracker** — Problems asked, feedback, Weak Areas tags, and action items.
  8. **Video Library** — Unified gallery aggregating Video Library entries + Video Links from Sessions, DSA, and CS Fundamentals.
- **Gamification**: XP & Level progression, daily streak counter, 70-day consistency heatmap, confetti celebrations, and synthesized Web Audio feedback.
- **Security & Auth**:
  - Dedicated **Login Page** (`Sign In`, `Create Account`, `Magic Link`, and Local Workspace Mode).
  - **PBKDF2-SHA256** (100,000 iterations + random salt) local auth & Workspace PIN Lock with 30s lockout after 5 failed attempts.
  - Strict `http(s)://`-only URL XSS sanitization, prototype-pollution-safe JSON parsing, SHA-256 `localStorage` integrity checksum, and production CSP / security headers (`vercel.json`).
  - Hardened Supabase PostgreSQL schema (`supabase/schema.sql`) with `ENABLE` + `FORCE ROW LEVEL SECURITY` on every table.
- **Mobile Notifications (PWA + Background Push + Calendar)**:
  - Installable PWA (`public/manifest.webmanifest`, `public/sw.js`) with Service Worker notifications & vibration.
  - Background mobile push via **ntfy** (`https://ntfy.sh`) + Supabase Edge Function (`supabase/functions/mobile-notifier/index.ts`).
  - 1-click `.ics` export with `-PT15M` mobile calendar alarms.

## Quick Start

```bash
npm install
npm run dev
```

## Optional Supabase Cloud Setup

1. Run `supabase/schema.sql` (and optionally `supabase/seed_rpc.sql`) in your Supabase SQL Editor.
2. Copy `.env.example` to `.env.local` and set:
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
   ```
3. Restart `npm run dev` or deploy to Vercel (`vercel.json` includes production CSP & security headers).
