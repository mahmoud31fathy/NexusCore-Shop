# Basket customer app

Next.js app and its backend together. Shops, products, orders and order status are in Supabase (Postgres). Needs Node 22.18 or newer.

## First time

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in `DATABASE_URL`.
3. `npm run db:setup` creates the tables and adds the sample shops. Run it again after an update that adds a file to `supabase/migrations`: it runs only the new files and leaves your data alone.

```bash
npm run dev     # http://localhost:3000
npm test        # uses its own Postgres in memory, never Supabase
npm run build && npm start
```

## Settings

They live in `.env.local`, which never goes to GitHub.

| Variable | Meaning |
| --- | --- |
| `DATABASE_URL` | Supabase dashboard > Connect > Transaction pooler, with the database password in it. Only the server uses it. |
| `ADMIN_KEY` | A long random secret for admins. It opens `/admin`, and signs them in to every order. **Without it the app is a demo: orders move to "delivered" by themselves, and the discount code, wallet and points show as samples.** With it, only shops, riders and admins move orders. Changing it signs every admin device out. |
| `SUPABASE_URL`, `SUPABASE_KEY` | The project URL and publishable key, for customer sign-in. Without them the account page has no sign-in. |

The tables are in `supabase/migrations`. Row level security is on with no policies, so Supabase's public key can read nothing: everything goes through the API below.

## Going online

The app is ready for Vercel. `vercel.json` runs it in Dublin, next to the Supabase project.

1. Push this folder to GitHub. `.env.local` stays behind, `.gitignore` sees to that.
2. Vercel > Add New > Project: import the repository. It recognises Next.js, so change no build settings.
3. Before the first deploy, add every variable from the Settings table under Environment Variables. Use a new `ADMIN_KEY`, not the one from your computer.
4. Run `npm run db:setup` from your computer whenever `supabase/migrations` has a new file, before deploying the code that needs it.
5. After deploying, place an order, move it through `/staff`, and cancel or finish it.

The hosted app and your computer share one database, so test orders made on either show on both.

Before real customers:

- Set up the email sender (see Customer sign-in).
- Replace the sample shops at `/admin`.
- Remove the `X-Robots-Tag` line in `next.config.ts`, which keeps the app out of Google.
- Publish a privacy notice: orders hold names, phone numbers and addresses.
- Check the plans. Supabase's free plan pauses a project that nobody uses for a week, and Vercel's free plan is not for commercial use.

Limits per visitor: 20 staff or admin sign-ins in 15 minutes, 30 orders and 30 sign-in emails in 10 minutes. Per email address: 5 codes and 10 tries in 10 minutes. They rely on the host setting `X-Forwarded-For` itself, as Vercel does.

## API

Amounts are in piastres (100 = 1 EGP). Errors come as `{ "error": "..." }`: `bad_request` 400, `wrong_code` 403, `not_found` 404, `prices_changed` and `too_late` 409, `too_many` 429, `no_email` 502.

| Request | What it does |
| --- | --- |
| `GET /api/catalog` | Sections, shops and products. |
| `POST /api/account` | `{ email }` sends a sign-in code. `{ email, code }` signs in and moves this browser's orders to the account. |
| `DELETE /api/account` | Signs this browser out. |
| `GET /api/orders` | The account's orders, or this browser's when nobody is signed in, newest first. |
| `POST /api/orders` | `{ requestId, cart: { productId: qty }, profile: { name, phone, address }, total }`. The server prices the basket itself and refuses when `total` differs. The same `requestId` never orders twice. |
| `DELETE /api/orders/:id` | Cancels the customer's own order, until a shop starts on it. |
| `GET /api/staff/orders` | Active orders. Riders and admins get whole orders, a shop only its own part, without the customer, the other shops or the totals. |
| `PATCH /api/staff/orders/:id` | `{ storeId, status }` with `preparing`, `ready`, `picked_up` or `delivered` (this last one also needs the customer's `code`), or `{ status: "cancelled" }`. A shop may only send `preparing` and `ready` for itself, a rider the other three. |

The staff requests need the header `Authorization: Bearer <key>` with a personal key or `ADMIN_KEY`, or the cookie from `POST /api/login` with `{ role: "staff" or "admin", key }`.

These need `ADMIN_KEY` the same way: `POST /api/admin/stores` and `POST /api/admin/products` save a shop or product, with an `id` they change it, without one they add it. `/api/admin/team` adds a person with `POST { name, storeId }` (no `storeId` = rider), makes a new key with `PATCH { id }`, and removes one with `DELETE { id }`.

## Customer sign-in

Signing in is optional: customers can order without it. Supabase sends the code and checks it, then the app keeps its own session for a year.

Supabase's built-in email reaches only members of its own team, a few times an hour, so set this up before customers use it:

1. Supabase dashboard > Authentication > Emails > SMTP Settings: connect an email sending service.
2. In the same place, under Templates, put this in both **Confirm sign up** and **Magic link or OTP**, in place of the link:

```html
<h2>Basket</h2>
<p>كود الدخول / Your code: <strong>{{ .Token }}</strong></p>
```

## Shop and rider screen

Each person has their own key, made by an admin at `/admin/team`. The key is shown once and only a hash of it is stored. A new key or removing the person signs out all their devices at once.

At `/staff`, a shop sees only its own part of each order and marks it as preparing or ready. A rider sees every active order with the customer, address and cash, and collects, delivers with the customer's code, or cancels. Riders are not assigned to orders yet, so each one sees them all. Admins see everything. New orders appear within 5 seconds.

## Admin screen

Open `/admin` and sign in with `ADMIN_KEY` to add and edit shops, products and prices. Changes reach customers at once; orders already placed keep their names and prices. Nothing is deleted: untick "On sale" or "Visible to customers" to hide it. A new shop shows once it has a product on sale.

## Not on the server yet

Online payment, discounts, wallet and points: the demo shows samples of them kept on the device, and the server records the full cash price. Name, phone and address stay on the device; a new phone fills them in from the last order.
