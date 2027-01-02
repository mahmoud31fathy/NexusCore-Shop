# API

[Back to the README](../README.md)

- [Connect a shop's system](#connect-a-shops-system): for shops that want their own software to send products and receive orders.
- [The app's own requests](#the-apps-own-requests)

## Connect a shop's system

An admin opens the shop in `/admin` and creates a key under "Connect the shop's system". It is shown once and opens only that shop. Send it with every request:

```
Authorization: Bearer catchy_...
```

Prices are whole piastres (100 = 1 EGP). A key may make 120 requests a minute, then gets `too_many` 429. These addresses start with `/api/v1` and keep working when the app itself changes. A change that would break them gets a new `/api/v2`.

| Request | What it does |
| --- | --- |
| `GET /api/v1/products` | The shop's products as the app has them. |
| `PUT /api/v1/products` | `{ products: [...] }`, 1 to 500 at a time. Adds products and changes the ones whose `sku` is known. All are saved or none. |
| `GET /api/v1/orders` | Orders to prepare or hand over now. Ask every 15 to 30 seconds. |
| `GET /api/v1/orders/:id` | One order, also after it left or was cancelled. |
| `PATCH /api/v1/orders/:id` | `{ "status": "preparing" }`, `{ "status": "ready" }`, or `{ "gone": "<sku>" }` when an item ran out. |

A product. Only `sku` is always needed, and a new one also needs `name` and `priceMinor`. Fields you leave out stay as they are.

```json
{
  "sku": "RICE-1KG",
  "name": "أرز مصري",
  "about": "كيس وزن كيلو",
  "priceMinor": 3800,
  "wasMinor": 4500,
  "stock": 24,
  "available": true
}
```

- `sku`: the shop's own code. English letters, digits and `_ . / -`, up to 64.
- `stock`: orders lower it, and at 0 the product is not for sale. `null` means it is not counted.
- `wasMinor`: the price before a discount, or `null`.
- When something is wrong, the answer names it: `{ "error": "bad_request", "problems": [{ "index": 3, "field": "priceMinor" }] }`.

An order:

```json
{
  "id": "24817",
  "placedAt": "2027-01-03T12:00:00.000Z",
  "status": "placed",
  "ifMissing": "remove",
  "items": [{ "sku": "RICE-1KG", "id": "hoda-rice", "name": "أرز مصري", "qty": 2, "priceMinor": 3800, "gone": false }]
}
```

`status` goes `placed`, `preparing`, `ready`, `picked_up`, `delivered`, or becomes `cancelled`. The customer's `phone` is there only when `ifMissing` is `call`. The name, the address and the other shops are never sent.

## The app's own requests

Amounts are in piastres (100 = 1 EGP). Errors come as `{ "error": "..." }`: `bad_request` 400, `wrong_code` 403, `not_found` 404, `prices_changed`, `too_late`, `too_early`, `closed` and `out_of_stock` 409, `sign_in` 403, `too_many` 429, `no_email` 502.

| Request | What it does |
| --- | --- |
| `GET /api/catalog` | Sections, shops and products. `wasMinor` is the price before a discount; orders charge `priceMinor`. |
| `POST /api/searches` | `{ name }`. Counts a product, shop or kind of food opened from search, for the "most searched" list. |
| `POST /api/account` | `{ step: "register", email, password }` emails a code and a link, also for a forgotten password. `{ step: "confirm", email, code or link, password }` sets the password and signs in. `{ step: "login", email, password }` signs in. Both move this browser's orders to the account. |
| `PUT /api/account` | `{ name, phone, area, address }` saves the signed-in customer's details to the account. |
| `DELETE /api/account` | Signs this browser out. |
| `GET /api/orders` | The account's orders, or this browser's when nobody is signed in, the last 50, newest first. |
| `POST /api/orders` | `{ requestId, cart: { productId: qty }, profile: { name, phone, area, address }, ifMissing, total }`. `ifMissing` is `remove` (default), `replace` or `call`. The server prices the basket itself and refuses when `total` differs. The same `requestId` never orders twice. A guest may have 2 orders on the way (`sign_in`), an account 10. |
| `DELETE /api/orders/:id` | Cancels the customer's own order, until a shop starts on it. |
| `PATCH /api/orders/:id` | `{ storeId, stars }`, 1 to 5: the customer rates a shop of their delivered order. Sending it again replaces the rating. |
| `POST /api/together` | `{ name, cart }` starts a shared basket. Its `id` is in the link, `/together/:id`. |
| `/api/together/:id` | `GET` shows it (only the host's name until you join), `POST { name, cart }` joins, `PUT { cart, area }` saves your own part (the host's `area` sets the delivery price), `DELETE { person }` takes someone out. Up to 10 people. The host orders it by sending `basket` in place of `cart` to `POST /api/orders`. Errors also `full` 409. |
| `GET /api/staff/orders` | Active orders. Admins get whole orders with their history. A rider gets the orders nobody took, without the customer, and their own in full. A shop gets only its own part, without the customer, the other shops or the totals. It gets the phone only when the customer chose to be called about missing items. |
| `PATCH /api/staff/orders/:id` | `{ claim: true }` when a rider takes the order, `{ claim: false }` to give it back before collecting. `{ storeId, status }` with `preparing`, `ready`, `picked_up` or `delivered` (this last one also needs the customer's `code`), `{ storeId, gone: productId }` when the shop ran out of an item (the total goes down; `last_item` 409 for its only item left), or `{ status: "cancelled" }`. A shop may only send `preparing`, `ready` and `gone` for itself, a rider the others, and only for an order they took. Collecting needs `ready`, and handing over needs `picked_up` (`too_early`). |

The staff requests need the header `Authorization: Bearer <key>` with a personal key, or the cookie from `POST /api/login` with `{ email, password }`, where the password is that key. The owner signs in with `ADMIN_KEY` the same way. `DELETE /api/login` signs out.

These need an admin the same way: `POST /api/admin/stores` and `POST /api/admin/products` save a shop or product, with an `id` they change it, without one they add it. `/api/admin/team` adds a person with `POST { name, email, storeId }` (no `storeId` = rider, `admin: true` = admin), makes a new key with `PATCH { id }`, and removes one with `DELETE { id }`.

`POST /api/admin/keys` with `{ storeId, name }` makes a key for a shop's system, and `DELETE { id }` removes it.
