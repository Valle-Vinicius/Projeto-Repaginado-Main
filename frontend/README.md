# Frontend

The React migration is incremental. Login, dashboard, and products use React 19 + TypeScript, React Router, Tailwind CSS 4, and Framer Motion. The dashboard and products pages read live data from `/api/dashboard` and `/api/produtos`; the other inventory pages remain on the Vite multi-page HTML/JavaScript setup for now. Vite builds both versions so the legacy routes keep working during migration.

Run the frontend with `npm run dev:frontend`. Validate TypeScript with `npm run typecheck` and create the production build with `npm run build`.

The React entry point is `index.html`; its routes and the temporary handoff to legacy pages are in `src/app/main.tsx`. Keep the legacy Vite entries and Vercel rewrites until each page is migrated.
