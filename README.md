# PitFlow

*Your business. In motion.*

PitFlow is an AI business manager for independent tyre shops and garages.

## What's here so far

| Screen | Address | Status |
| --- | --- | --- |
| Dashboard | `/` | Demo figures only |
| Customers & Vehicles | `/customers` | Demo data, search, add customer, add vehicle (not saved yet) |

Everything uses made-up demo data. No real customer data should be added until the database, logins and privacy safeguards are in place.

## Project layout

- `app/page.tsx`: the dashboard
- `app/customers/page.tsx`: customers and their linked vehicles
- `components/AppShell.tsx`: the sidebar and header shared by every screen
- `components/brand.tsx`: PitFlow colours, tyre logo and icons

## Running it (on Windows)

```
npm.cmd install
npm.cmd run dev
```

Then open http://localhost:3000.

## Shops, invitations and the database

- One database holds every shop. Security rules keep each shop's records to its own team.
- An invitation decides which shop someone joins. Without one they belong to no shop.
- `/admin` is for PitFlow's platform admins (table `platform_admins`): it creates a shop and invites its owner through the `create-shop` Edge Function.
- `supabase/migrations/` must match the live project. A migration is only done once it has been applied to the live database as well as committed.
