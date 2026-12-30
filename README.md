# Admin

Standalone, unbranded Next.js property management admin dashboard starter with placeholder values.

## Features

- Bookings management, statuses, conflicts, and manual booking creation
- Occupancy tape chart and reference calendar (`/admin/calendar`)
- Revenue analytics dashboard and CSV export
- Rate calculator & dynamic pricing matrix editor
- Guest messaging helpers (confirmation notes, inquiry holds, guest guide, review invites)
- Alerts, push notification hooks, and configurable settings
- Multi-language admin UI scaffolding

## Getting Started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy environment variables and update them with your own credentials:

   ```bash
   cp .env.example .env.local
   ```

3. Update starter property details in:
   - `app/data/resortData.js`
   - `app/data/nearbyPlaces.js`
   - `app/admin/_lib/cabanas.js`
   - `app/utils/contact.js`
   - `public/admin-manifest.json`

4. Run the development server:

   ```bash
   npm run dev
   ```

   Open `http://localhost:3000` (redirects to `/admin`).

## Scripts

- `npm run dev` — Start local development server
- `npm run build` — Build for production
- `npm run start` — Start production server
- `npm run lint` — Run ESLint
- `npm run typecheck` — Run TypeScript type check (`jsconfig.json`)
