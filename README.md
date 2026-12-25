# Komyut waitlist

Sign-up site for drivers and commuters in Lipa City and Ibaan who want the early release of Komyut. Drivers get in first. Live at https://komyutlipa.vercel.app (the old sakaywaitlist.vercel.app also works). Vercel (static pages and functions) with PostgreSQL on Supabase.

- `/` the call to action, the six routes and the form. `/?role=driver#waitlist` opens it with Driver chosen, for posters.
- `/admin` the owner’s page (`ADMIN_PASSWORD`): how many drivers and commuters, sign-ups by route, search, copy emails, download. Drivers are listed first.
- An email can only join once.

## Deploy to Vercel
1. Import this repository in Vercel.
2. Add two environment variables: `DATABASE_URL` (Supabase connection string) and `ADMIN_PASSWORD` (long and private).
3. Deploy. The `waitlist_signups` table is created on the first request, or run `waitlist_schema.sql` yourself.

## Posters
`posters/build.py` draws them from the app's own logo files and `posters/render.sh` turns them into pictures in `posters/options`. If the site's address changes, change `SITE` in `build.py` and draw them again: the QR codes contain the address.

## Install page and poster
The QR code on `posters/install/*.png` opens `/get`, which shows the right button for iPhone or Android. Until the app can be installed it offers the waitlist. When it can, put the two addresses at the top of `public/get.js`; the printed posters stay valid. `posters/scene.js` is the 3D picture, `posters/install.py` adds the words. Use `install-early-release.png` until both phones can install, then `install-app.png`.
