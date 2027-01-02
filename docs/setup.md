# Setup and running

[Back to the README](../README.md)

## Settings

They live in `.env.local`, which never goes to GitHub.

| Variable | Meaning |
| --- | --- |
| `DATABASE_URL` | Supabase dashboard > Connect > Transaction pooler, with the database password in it. Only the server uses it. |
| `ADMIN_KEY` | A long random secret for admins. It opens `/admin`, and signs them in to every order. **Without it the app is a demo: orders move to "delivered" by themselves, and the discount code, wallet and points show as samples.** With it, only shops, riders and admins move orders. Changing it signs every admin device out. |
| `SUPABASE_URL`, `SUPABASE_KEY` | The project URL and publishable key, for customer sign-in. Without them the account page has no sign-in. |

The tables are in `supabase/migrations`. Row level security is on with no policies, so Supabase's public key can read nothing: everything goes through the [API](api.md).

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

## Customer sign-in

An account is optional: customers can order without one. They register at `/register` and sign in at `/login` with an email and password, and `/forgot` sets a new password. Supabase keeps the passwords and sends the emails, then the app keeps its own session for a year.

The email holds a code and a link to `/confirm`. The password is set only after one of them proves the address. A link opened in another browser asks for the password again, so nobody can register someone else's email with a password of their own.

In the Supabase dashboard, under Authentication:

1. Emails > SMTP Settings: connect an email sending service. The built-in one reaches only the project's own team.
2. Emails > Templates: put `supabase/templates/code.html` in both **Confirm sign up** and **Magic link or OTP**. Change the site's address in it when the domain changes.
3. Sign In / Providers > Email: Email OTP length 6.

## Shop and rider screen

People at work sign in at `/staff/login` with their email and a password made by an admin at `/admin/team`. The password is shown once and only a hash of it is stored. A new password or removing the person signs out all their devices at once.

At `/staff`, a shop sees only its own part of each order and marks it as preparing or ready. A rider sees the orders nobody took and the area each one goes to. After taking one, they see the customer, address and cash, collect what the shops have packed, and deliver with the customer's code. No other rider sees that order any more. Admins see everything, with the history of who did what, and can free an order for another rider. New orders appear within 5 seconds.

## Admin screen

Sign in at `/staff/login` as an admin to add and edit shops, products and prices. Changes reach customers at once; orders already placed keep their names and prices. Nothing is deleted: untick "On sale" or "Visible to customers" to hide it. A new shop shows once it has a product on sale.

- **Stock** is optional. When a product has a number, orders lower it and it goes off sale at 0.
- **Opening hours** are optional, in Cairo time. A closed shop still shows, but takes no orders.
- **Areas** set the delivery price, from the shop to the centre of the customer's area. They are in the `areas` table; correct their places there.
- **A shop's own system** can send products and receive orders. Create its key at the bottom of the shop's page, and give its developer the [connection guide](api.md#connect-a-shops-system).

The owner signs in with any email and `ADMIN_KEY` as the password, then adds the other admins at `/admin/team`.

## Not on the server yet

Online payment, discounts, wallet and points: the demo shows samples of them kept on the device, and the server records the full cash price. Name, phone and address stay on the device; a new phone fills them in from the last order.
