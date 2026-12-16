# Bloomy Creations

Online catalogue for **Bloomy Creations**. Customers browse products (no login) and order through an
Instagram DM to **@bloomy_creations__**. Delivery charges are confirmed in the chat. You manage
everything from a private admin panel at `/admin`.

Built with Next.js 15, Tailwind CSS, shadcn/ui and Supabase (database, image storage, admin login).
Hosting on Vercel. Both have free plans that are enough to start.

---

## 1. Run it on your computer (local mode)

Without Supabase the site runs in **local mode**: products, categories, banners, pages and settings are saved
to `.local-data/db.json` and uploaded photos to `.local-data/uploads/`. On first run it is filled with
sample products you can edit or delete.

```bash
npm install
cp .env.example .env.local   # set ADMIN_PASSWORD and ADMIN_SESSION_SECRET (any long random text)
npm run build && npm start   # open http://localhost:3000, admin at /admin
```

Local mode works only on this computer. It does **not** work on Vercel (the server there cannot save
files), so connect Supabase before putting the site online. Back up the `.local-data` folder to keep your data.
To start fresh, stop the server and delete `.local-data`.

## 2. Set up Supabase (one time, ~10 minutes)

1. Create a free account at [supabase.com](https://supabase.com) and click **New project**.
2. Open **SQL Editor -> New query**, paste the contents of
   [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql) and click **Run**.
   This creates all tables, security rules, the `media` image bucket and the default pages.
3. Open **Authentication -> Users -> Add user -> Create new user**. Enter your email and a strong
   password and tick **Auto Confirm User**.
4. Back in **SQL Editor**, make that user the admin:

   ```sql
   insert into public.admins (email) values ('you@example.com');
   ```

5. Open **Project Settings -> API** and copy the **Project URL** and the **anon public** key into `.env.local`
   (once these are set, the site uses Supabase instead of local mode):

   ```
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   ```

6. Optional but recommended: **Authentication -> Sign In / Providers -> Email**, turn **off**
   "Allow new users to sign up" so nobody else can create accounts.
7. Restart `npm run dev` and sign in at `http://localhost:3000/admin`.

## 3. Put it online with Vercel

1. Push this folder to a GitHub repository.
2. At [vercel.com](https://vercel.com) click **Add New -> Project** and import the repository.
3. Add the three environment variables from `.env.local`. Set `NEXT_PUBLIC_SITE_URL` to your live
   address, e.g. `https://bloomycreations.in`.
4. Click **Deploy**. Every push to GitHub redeploys automatically.
5. To use your own domain: Vercel project -> **Settings -> Domains**.

Put the website link in your Instagram bio.

---

## Using the admin panel (`/admin`)

| Section | What you can do |
| --- | --- |
| Dashboard | Product counts, order-button clicks (last 30 days), most wanted products, low-stock items |
| Products | Add / edit / duplicate / hide / delete. Multiple photos (drag to reorder), price & sale price, stock, category, tags, labels (Featured, New, Bestseller), options with extra price (Size, Colour...), customer inputs (Name to print, Gift message, Date), delivery note, SEO |
| Categories | Categories and sub-categories with image, order and visibility |
| Banners & Ads | Home slider (separate desktop & mobile images), announcement bar, popup offer. Optional start/end dates |
| Pages | About, FAQ, Contact or any new page. Separate blocks with a blank line; a short first line ending in `?` or `:` becomes a card heading (great for FAQs) |
| Delivery | Delivery note, customer location form (on/off, required), free-delivery offer above an amount |
| Store settings | Name, tagline, logo, colours (with presets), fonts, Instagram username, WhatsApp, social links, order message template |

Photos are resized and compressed in the browser before upload, so you can upload straight from your phone.

### How ordering works

1. Customer opens a product, picks options, fills customer inputs, quantity and (optionally) pincode/city/state and delivery speed.
2. Taps **Order on Instagram**. The order message is copied and your Instagram chat opens (`ig.me/m/bloomy_creations__`).
3. Customer pastes and sends. You reply with the delivery charge and payment details.

### Getting paid (free UPI)

In **Store settings -> UPI payments** enter your UPI ID (and optionally upload your own QR). The site then shows a
**Pay via UPI** page at `/pay` with a QR code, copy-able UPI ID and an "open UPI app" button. There are no fees: money goes
straight to your bank. After confirming a customer's total on Instagram, use **Payment link for a customer** in the
same section to copy a link like `/pay?amount=1249` and send it in the chat. Check your UPI app or bank SMS for
the payment (and ask for the screenshot) before dispatching.

Edit the message in **Store settings -> Order message**. Placeholders:
`{store} {product} {sku} {price} {quantity} {total} {options} {custom_fields} {delivery} {link}`

---

## Project structure

```
app/(public)/          storefront: home, shop, category/[slug], p/[slug], categories, [page]
app/admin/             login, panel (dashboard, products, categories, banners, pages, delivery, settings), server actions
components/store/      header, search, carousel, product card/rail/grid, filters, footer, bottom nav
components/OrderOnInstagram.tsx   order panel, location form, message, Instagram/WhatsApp
lib/data.ts            public data queries (falls back to demo data when Supabase is not set)
lib/orderMessage.ts    builds the DM text from the template
supabase/migrations/   database schema and security rules
middleware.ts          protects /admin
```

## Notes

- Public pages are cached and refresh within 60 seconds. Saving anything in the admin refreshes them immediately.
- Only emails listed in the `admins` table can change data or upload images. This is enforced by
  Supabase Row Level Security, not just the UI.
- The site is installable on phones ("Add to Home Screen") and generates its icons from your logo/colours.
