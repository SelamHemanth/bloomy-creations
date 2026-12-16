# Bloomy Creations

Online store for **Bloomy Creations**. Anyone can browse; customers create an account to use the cart,
wishlist and coupons, place an order, then send the order message in an Instagram DM to **@bloomy_creations__**.
Delivery charges are confirmed in the chat. You manage everything from a private admin panel at `/admin`.

Built with Next.js 15, Tailwind CSS and shadcn/ui, hosted on Vercel. There is no paid database: data is stored as
JSON files in a **private GitHub repository** (or in `.local-data/` on your computer).

---

## 1. Run it on your computer

```bash
npm install
cp .env.example .env.local   # set ADMIN_PASSWORD and SESSION_SECRET (any long random text)
npm run build && npm start   # open http://localhost:3000, admin at /admin
```

Without the `GITHUB_DATA_*` settings, data is saved to `.local-data/db.json` and photos to `.local-data/uploads/`.
On first run it is filled with sample products and three coupons. Back up `.local-data` to keep it; delete it to start fresh.

## 2. Data store: private GitHub repo

The live site saves everything (products, photos, customers, carts, orders, coupons) in a private repo,
one file per table in `data/` and photos in `uploads/`. Every change is a commit, so you get full history for free.

```
GITHUB_DATA_REPO=SelamHemanth/bloomy-creations-data
GITHUB_DATA_TOKEN=<token with read/write access to that repo's contents>
GITHUB_DATA_BRANCH=main
GITHUB_DATA_COMMIT_NAME=Hemanth Selam
GITHUB_DATA_COMMIT_EMAIL=hemanth.selam@gmail.com
```

Best practice for the token: a **fine-grained token** limited to the data repo with *Contents: Read and write*
(GitHub -> Settings -> Developer settings -> Fine-grained tokens). If the token is revoked or expires, the site can
still be viewed but nothing can be saved until you set a new one in Vercel and redeploy.

## 3. Vercel

Environment variables (Project -> Settings -> Environment Variables), then redeploy:

| Name | Value |
| --- | --- |
| `ADMIN_PASSWORD` | Password for `/admin` |
| `SESSION_SECRET` | Long random text (signs login cookies; changing it logs everyone out) |
| `NEXT_PUBLIC_SITE_URL` | `https://bloomy-creations.vercel.app` (or your domain) |
| `GITHUB_DATA_*` | See section 2 |
| `SMTP_HOST` `SMTP_PORT` `SMTP_USER` `SMTP_PASS` `MAIL_FROM` | Optional, for password-reset emails |

Deploy from this folder with `vercel deploy --prod`. To use your own domain: Project -> **Settings -> Domains**.

### Password-reset emails (optional)

With Gmail: turn on 2-step verification for the business account, create an **App password**
(Google Account -> Security -> App passwords), then set `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`,
`SMTP_USER=<gmail address>`, `SMTP_PASS=<app password>`, `MAIL_FROM=Bloomy Creations <gmail address>`.
Without these, "Forgot password" asks the customer to message you on Instagram, and you can reset it from
**Admin -> Customers -> Reset password** (shows a one-time temporary password to send them).

---

## Customers

- **Sign up** with name, unique username, email, mobile number and password. **Log in** with username, email *or* mobile.
- **Cart**: add to cart / buy now on any product (with options and personalisation), change quantity, save for later.
- **Coupons**: apply in the cart; the cart lists coupons available to them. Rules are checked again on the server.
- **Checkout**: delivery address (saved to the account), normal/urgent speed, need-by date. Placing the order gives an
  order number and a ready message to paste in the Instagram (or WhatsApp) chat.
- **My account**: orders with a live tracking timeline, wishlist, coupons, profile, address, change password.

## Admin panel (`/admin`)

| Section | What you can do |
| --- | --- |
| Dashboard | Product counts, order clicks, most ordered products, low-stock items |
| Orders | Every order with customer, items, address and coupon. Update **status** (Placed -> Confirmed -> Packed -> Shipped -> Out for delivery -> Delivered, or Cancelled), **delivery charge**, courier, tracking number/link and a message to the customer. The customer sees it on their order page. Copy a UPI pay link for the final total |
| Coupons | Percentage or flat discounts, max discount, minimum order, first order only, start/end dates, total and per-customer limits, hidden (secret) codes |
| Customers | Accounts with order counts; reset a password; delete an account (orders are kept) |
| Products | Photos, price and sale price, stock, category, tags, labels, options with extra price, customer inputs, delivery note, SEO |
| Categories / Banners & Ads / Pages | Categories, home slider, announcement bar, popup offer, About/FAQ/Contact pages |
| Delivery | Delivery note, free delivery above an amount |
| Store settings | Name, logo, colours, fonts, Instagram, WhatsApp, social links, UPI payments |

### Order flow

1. Customer places the order on the site (status **Placed**) and sends you the message on Instagram.
2. You confirm the delivery charge in the chat and enter it on the order (**Confirmed**). Send the pay link.
3. As you pack and ship, update the status and add the courier and tracking number. The customer follows it in **My orders**.

### Getting paid (free UPI)

In **Store settings -> UPI payments** enter your UPI ID (and optionally your own QR). The `/pay` page shows a QR code
and an "open UPI app" button with no fees. Check your UPI app or bank SMS before dispatching.

---

## Project structure

```
app/(public)/          storefront, cart, login/signup/password reset, account (orders, wishlist, coupons, profile)
app/admin/             login, panel (orders, coupons, customers, products, ...), server actions
lib/db/                data store (local file / private GitHub repo) and query helpers
lib/auth/              admin and customer sessions, password hashing
lib/actions/           customer server actions (account, cart, wishlist, coupons, orders)
lib/cart.ts lib/coupons.ts   pricing and coupon rules (always checked on the server)
middleware.ts          protects /admin, /account and /cart
```

## Notes

- Public pages are cached and refresh within 60 seconds; admin changes refresh them immediately.
- Prices and coupons are recalculated on the server when an order is placed, so they cannot be tampered with.
- Passwords are stored as scrypt hashes. Changing a password logs out other devices.
