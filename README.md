# Urban Spice POS

Point of sale, kitchen display and back office for Urban Spice Pizza & Restaurant, plus the public online-ordering page.

Built with Next.js 16 (App Router), React 19, MongoDB Atlas (official `mongodb` driver, no ORM), Tailwind CSS and shadcn/ui. Full functional documentation lives in [DOCUMENTATION.md](DOCUMENTATION.md).

## Getting started

```bash
nvm use                 # Node 24 (see .nvmrc)
npm install
cp .env.example .env    # then fill in the values below
npm run db:indexes      # create the unique indexes (safe to re-run)
npm run db:seed         # optional, WIPES data: demo menu, tables and staff
npm run dev             # http://localhost:3000
```

### Environment variables

| Name                                                                   | Required          | Purpose                                                                                                                                                              |
| ---------------------------------------------------------------------- | ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                                         | yes               | MongoDB Atlas connection string                                                                                                                                      |
| `JWT_SECRET`                                                           | yes in production | Signs staff session cookies. The server refuses to issue or accept sessions in production without it. Use a long random string.                                      |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | for image uploads | Product and logo uploads                                                                                                                                             |
| `NEXT_PUBLIC_SITE_URL`                                                 | yes in production | Public address, e.g. `https://urbanspice.pk`. Used for the canonical URL, sitemap, robots.txt and social previews. On Vercel the production domain is used if unset. |

## Scripts

| Command                       | What it does                                                              |
| ----------------------------- | ------------------------------------------------------------------------- |
| `npm run dev`                 | Start the dev server                                                      |
| `npm run build` / `npm start` | Production build and server                                               |
| `npm run lint`                | ESLint (Next.js + TypeScript rules)                                       |
| `npm run typecheck`           | `tsc --noEmit`                                                            |
| `npm test`                    | Unit tests (Vitest)                                                       |
| `npm run check`               | Lint, typecheck and tests together, the same gate CI runs before building |

## Project layout

```
src/
  app/                 routes (App Router)
    (route)/_components  components used only by that route
    api/               route handlers; every staff endpoint calls requireUser()
    page.tsx           public online-ordering page
  components/
    ui/                shadcn/ui primitives (button, sheet, dialog, ...)
    POS/               point-of-sale building blocks
    landing/           public ordering page sections
    Sidebar.tsx        staff navigation
  context/AppContext   staff-side data store (loaded only on staff routes)
  lib/                 auth, shared types and helpers
    db/                MongoDB client, collection types, helpers, order loader
  proxy.ts             page-level auth redirects (Next 16 "proxy", formerly middleware)
scripts/               index setup, seed and one-off data migration scripts (npx tsx)
```

## Security model

- Staff sign in with email and password, which gives them an httpOnly JWT cookie that lasts 24 hours.
- `src/proxy.ts` redirects signed-out users away from staff pages. API routes check auth themselves with `requireUser(roles?)` from `src/lib/api-auth.ts`, because the proxy doesn't run on `/api`.
- Public endpoints are limited to `/api/public/*` and `/api/auth/login`, and both are rate-limited.

## Contributing

- Work on a branch and open a pull request into `main`. CI runs `npm run check` and a production build.
- Keep commits small, with an imperative subject line, e.g. "Add rider filter to orders page".
