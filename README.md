<div align="center">

<img src="src/app/icon.png" width="120" alt="Catchy logo">

# Catchy

**Catch all you need in one order. Many shops, one rider, one bill.**

[**Open the live app**](https://nexus-core-shop.vercel.app) &nbsp;·&nbsp; [Setup](docs/setup.md) &nbsp;·&nbsp; [API](docs/api.md)

<img src="docs/images/desktop.png" alt="Catchy home page in English on a laptop">

</div>

Catchy is a delivery web app for Madinaty, El Shorouk, Badr, El Rehab and Fifth Settlement. Dinner, groceries, coffee, bread and pharmacy items from different shops go in the same basket, and nearby shops share one delivery trip.

## Screenshots

| Home | Written list | Shared basket | Tracking |
| :---: | :---: | :---: | :---: |
| <img src="docs/images/home.png" width="200" alt="Home page in Arabic"> | <img src="docs/images/list.png" width="200" alt="A typed list matched to products"> | <img src="docs/images/shared.png" width="200" alt="Two people in one basket, with each share"> | <img src="docs/images/order.png" width="200" alt="An order on its way, with its stops"> |

## Features

**For customers**

- **One basket, many shops**, with the delivery cost worked out by trip and the saving shown.
- **Search** by section or kind of food, with recent and most searched items. It knows everyday and formal Arabic words.
- **Deals:** discounted prices in every shop, and a banner that moves between offers.
- **Written list:** type or paste a shopping list, and it finds the products across all shops.
- **Shared basket:** send a link, everyone adds from their own phone and sees what they owe.
- **Live order tracking**, with a delivery code for the rider.
- **Ratings, order again**, and a choice of what to do when an item runs out.
- **Arabic and English**, on phones and laptops. No account needed to order.

**For the team**

- **Shops** see only their part of each order, and mark it preparing or ready.
- **Riders** take an order, then see its stops, the address and the cash to collect.
- **Admins** manage shops, products, prices and staff logins.

## Built with

Next.js 16 · React 19 · TypeScript · Supabase (Postgres) · Vercel

## Quick start

You need Node 22.18 or newer and a Supabase project.

1. Install the packages with `npm install`.
2. Copy `.env.example` to `.env.local` and fill it in. [What each setting means](docs/setup.md#settings).
3. Create the tables and sample shops with `npm run db:setup`. Run it again when `supabase/migrations` has a new file; it leaves your data alone.
4. Start the app with `npm run dev` and open http://localhost:3000.

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the app for development |
| `npm test` | Runs the tests on a database in memory, never on Supabase |
| `npm run lint` | Checks the code |
| `npm run build` | Builds the app; `npm start` then runs it |

## Project map

| Folder | What is in it |
| --- | --- |
| `src/app` | Pages and API routes |
| `src/components` | Shared parts of the screens |
| `src/lib` | Prices, orders, accounts and other logic, with their tests |
| `supabase` | Database tables and the email template |
| `docs` | [Setup and running](docs/setup.md), [API](docs/api.md) |

## Not included yet

Payment is cash on delivery. Online payment, discount codes, wallet and points are not on the server yet, and the shops, prices, discounts, first "most searched" items and starting star ratings are samples.
