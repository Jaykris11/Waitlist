# SAKAY — Early Access Waitlist (Lipa City, Batangas)

Waitlist website for **SAKAY**, built for Vercel + Supabase PostgreSQL.

## Features
- **Commuter & Driver Role Selection:** Visitors choose **Commuter** or **Driver** so you can send the appropriate Early Access build on December 29, 2026.
- **Private Owner-Only Dashboard (`/admin`):** Waitlist counts and sign-up emails are never shown publicly. Only you can view totals, filter by Commuter/Driver, or export CSV using `ADMIN_PASSWORD`.
- **Duplicate Email Protection:** Prevents duplicate entries cleanly.

## Deploy to Vercel
1. Import `https://github.com/Jaykris11/Waitlist` in Vercel.
2. Add two **Environment Variables** in Vercel Project Settings:
   - `DATABASE_URL`: Your Supabase PostgreSQL connection string (`postgresql://postgres...:5432/postgres`).
   - `ADMIN_PASSWORD`: A strong private password for `/admin`.
3. Deploy! The `waitlist_signups` table is created automatically on first request (or you can run `waitlist_schema.sql` in Supabase SQL Editor).
