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
