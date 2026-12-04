# Lethun

A book studio for writers: plan, write, design and publish chapter books and picture books in English, Dhivehi and Arabic.

Runs on Cloudflare Workers: the React app (built with Vite) is served as static assets, and `worker/index.js` handles `/api/*`, storing everything in the D1 database `lethun-db` (created automatically on the first deploy).

## Settings (Cloudflare secrets)

- `AUTH_SECRET` (optional): signs sign-in sessions. If it is not set, Lethun creates a random key on first run and keeps it in its database
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`: Google sign-in
- `TEAM_PASSWORD`: only needed once, to bring the old team books into the owner's account
- `ANTHROPIC_API_KEY`: optional, AI help for the studio owner

## Commands

- `npm run dev`: app only, in the browser
- `npm run preview`: build and run the whole thing locally with Wrangler
- `npm run deploy`: build and deploy to Cloudflare
