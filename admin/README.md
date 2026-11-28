This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Deploy with Docker

The `Dockerfile` builds a Next.js standalone server (Node 22, Debian slim, runs as a non-root
user on port 3000). Build from this `admin/` directory.

`NEXT_PUBLIC_*` values are compiled into the browser bundle, so pass them as **build args**:

```bash
docker build -t elidz-admin \
  --build-arg NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co \
  --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key> \
  --build-arg NEXT_PUBLIC_APP_URL=https://admin.example.com \
  --build-arg NEXT_PUBLIC_SITE_URL=https://admin.example.com \
  .
```

Server secrets are passed at **run time** (never baked into the image; `.dockerignore` excludes
all `.env*` files except `.env.example`, which lists every variable):

```bash
docker run -d --name elidz-admin -p 3000:3000 --env-file .env.production elidz-admin
```

Required at run time: `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `SUPABASE_JWT_SECRET`,
`AUTH_JWT_SECRET`, `AUTH_PEPPER`, `CUSTOM_AUTH_ENABLED`, `APP_PUBLIC_URL` and
`EXPO_PUBLIC_APP_WEB_URL` (email links fall back to `http://localhost:3000` without them),
`SMTP_*` for email, and `GOOGLE_CLIENT_IDS` / `APPLE_CLIENT_IDS` for social sign-in.

Notes:

- `GET /api/health` is the liveness check (used by the image's `HEALTHCHECK`; it does not hit the database).
- Serve it over HTTPS behind a reverse proxy that sets `X-Forwarded-For`; auth rate limiting keys on it.
- Run a single replica: rate limits and duplicate-send protection are kept in memory per instance.
