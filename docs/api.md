# API

[Back to the README](../README.md)

Amounts are in piastres (100 = 1 EGP). Errors come as `{ "error": "..." }`: `bad_request` 400, `wrong_code` 403, `not_found` 404, `prices_changed` and `too_late` 409, `too_many` 429, `no_email` 502.

| Request | What it does |
| --- | --- |
| `GET /api/catalog` | Sections, shops and products. |
| `POST /api/account` | `{ step: "register", email, password }` emails a code and a link, also for a forgotten password. `{ step: "confirm", email, code or link, password }` sets the password and signs in. `{ step: "login", email, password }` signs in. Both move this browser's orders to the account. |
| `PUT /api/account` | `{ name, phone, address }` saves the signed-in customer's details to the account. |
| `DELETE /api/account` | Signs this browser out. |
| `GET /api/orders` | The account's orders, or this browser's when nobody is signed in, newest first. |
| `POST /api/orders` | `{ requestId, cart: { productId: qty }, profile: { name, phone, address }, ifMissing, total }`. `ifMissing` is `remove` (default), `replace` or `call`. The server prices the basket itself and refuses when `total` differs. The same `requestId` never orders twice. |
| `DELETE /api/orders/:id` | Cancels the customer's own order, until a shop starts on it. |
| `PATCH /api/orders/:id` | `{ storeId, stars }`, 1 to 5: the customer rates a shop of their delivered order. Sending it again replaces the rating. |
| `POST /api/together` | `{ name, cart }` starts a shared basket. Its `id` is in the link, `/together/:id`. |
| `/api/together/:id` | `GET` shows it (only the host's name until you join), `POST { name, cart }` joins, `PUT { cart }` saves your own part, `DELETE { person }` takes someone out. Up to 10 people. The host orders it by sending `basket` in place of `cart` to `POST /api/orders`. Errors also `full` 409. |
| `GET /api/staff/orders` | Active orders. Riders and admins get whole orders, a shop only its own part, without the customer, the other shops or the totals. It gets the phone only when the customer chose to be called about missing items. |
| `PATCH /api/staff/orders/:id` | `{ storeId, status }` with `preparing`, `ready`, `picked_up` or `delivered` (this last one also needs the customer's `code`), `{ storeId, gone: productId }` when the shop ran out of an item (the total goes down; `last_item` 409 for its only item left), or `{ status: "cancelled" }`. A shop may only send `preparing`, `ready` and `gone` for itself, a rider the other three. |

The staff requests need the header `Authorization: Bearer <key>` with a personal key or `ADMIN_KEY`, or the cookie from `POST /api/login` with `{ email, password }`, where the password is that key.

These need an admin the same way: `POST /api/admin/stores` and `POST /api/admin/products` save a shop or product, with an `id` they change it, without one they add it. `/api/admin/team` adds a person with `POST { name, email, storeId }` (no `storeId` = rider, `admin: true` = admin), makes a new key with `PATCH { id }`, and removes one with `DELETE { id }`.
