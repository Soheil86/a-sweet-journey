# Arezoo's Sweet Journey

The online shop for Arezoo's cakes and pastries, in German and English.

- **Customers** browse by category or search, fill a cart and pay with PayPal, credit card or
  cash on delivery. They follow their orders in their account and can review the
  products they bought.
- **Admins** manage products (with photo upload), orders and users, and see the revenue on a
  dashboard.

**Live:** [asweetjourney.de](https://asweetjourney.de)

![Home page](docs/screenshots/home.jpg)

| Search, with category filter                   | Product page                                  |
| ---------------------------------------------- | --------------------------------------------- |
| ![Search results](docs/screenshots/search.jpg) | ![Product page](docs/screenshots/product.jpg) |

| After paying: what happens next                         | On a phone, in German                                       |
| ------------------------------------------------------- | ----------------------------------------------------------- |
| ![Order page after payment](docs/screenshots/order.png) | ![Order page on a phone](docs/screenshots/order-mobile.png) |

| The order email (React Email + Resend)                        | Admin dashboard                                          |
| ------------------------------------------------------------- | -------------------------------------------------------- |
| ![Order confirmation email](docs/screenshots/order-email.png) | ![Admin dashboard](docs/screenshots/admin-dashboard.png) |

<sub>The customers, orders and revenue in the screenshots are made up.</sub>

## Tech

- **Next.js 16** (App Router, server actions) with **React 19** and TypeScript
- **next-intl** for German and English (`messages/de.json`, `messages/en.json`)
- **Prisma 7** on a **Neon** Postgres database
- **Auth.js v5** (email + password, sessions in a signed cookie)
- **PayPal** and **Stripe** for payments, **Vercel Blob** for product photos
- **Resend** and **React Email** for order emails
- **Tailwind CSS v4** and shadcn components (on Base UI)
- **Jest** for tests; hosted on **Vercel**

## Getting started

Needs Node.js 24 (see `.nvmrc`).

```bash
npm install                # also runs `prisma generate`
cp .env.example .env       # then fill in the values (each one is explained there)
npm run dev                # http://localhost:3000
```

To fill an **empty** database with sample products and users:

```bash
npm run db:seed
```

> ⚠️ `db:seed` first **deletes all orders, products and users** in the database
> that `DATABASE_URL` points to. Never run it against the live shop.

## Scripts

| Command             | What it does                                                      |
| ------------------- | ----------------------------------------------------------------- |
| `npm run dev`       | Starts the shop locally                                           |
| `npm run build`     | Builds it like Vercel does                                        |
| `npm test`          | Runs the tests (fake database and payments: nothing real changes) |
| `npm run typecheck` | Checks the TypeScript types                                       |
| `npm run lint`      | ESLint, then checks that both languages have the same texts       |
| `npm run format`    | Formats all files with Prettier (`format:check` only checks)      |
| `npm run db:seed`   | Sample data, see the warning above                                |
| `npm run email:dev` | Previews the order emails at http://localhost:3001                |

GitHub runs typecheck, lint, format check and tests on every push
(`.github/workflows/ci.yml`).

## Project layout

```
app/[locale]/        Pages, by language (/de/..., /en/...)
  (root)/            The shop: home, products, cart, checkout, orders, profile
  (auth)/            Sign in and sign up
  admin/             Admin area: overview, products, orders, users
app/api/             Auth.js, the photo upload endpoint and the Stripe webhook
emails/              Order email templates (customer: placed, paid, cancelled; admins: new order); npm run email:dev
components/
  ui/                shadcn components (kept as generated)
  shared/            Shared by the shop pages (header, footer, order parts, form fields, ...)
  admin/             Admin tables, list page frame
lib/
  actions/           Server actions ('use server'): each one checks who is calling
                     (order: the customer's orders, payment: paying online, admin-*: admins only)
  auth-guard.ts      requireUser / requireAdmin for pages, getAdminId for actions
  products.ts        Reads products
  storefront.ts      What the home page shows (favourites, categories) and the product search
  reviews.ts         Reads product reviews; only customers with a paid, delivered order can write one
  session.ts         getUserId / getSignedInUser (server-only)
  validators.ts      Zod schemas for forms and stored data
  pricing.ts         Prices: all include VAT (7%), free shipping from 100 €
  orders.ts          The order list query, for the customer's and the admin's list
  order-payment.ts   Marks orders as paid, and the Stripe payment of an order
  order-emails.tsx   Sends the order emails through Resend: customers in the order's
                     language, admins in the shop's default language
messages/            The texts in English and German
prisma/              Database schema and migrations
tests/               Jest tests
```

## Database changes

Edit `prisma/schema.prisma`, then create and apply a migration:

```bash
npx prisma migrate dev --name what-changed
```

This changes the database in `DATABASE_URL`. Vercel's build does **not** run
migrations, so the live database must have the migration before code that
needs it goes live.

## Deploying

Vercel deploys every push: `main` goes live, other branches get a preview
address. Settings (database, PayPal, Stripe, sign-in secret, Blob) are set in the Vercel
project under Environment Variables; `.env.example` lists them all.

Sign in with Google is on when `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` are set.
Add `https://<your-domain>/api/auth/callback/google` to the OAuth client's
Authorized redirect URIs in Google Cloud Console.

Stripe reports payments to `/api/webhooks/stripe`. Create that webhook in the
Stripe dashboard (event `payment_intent.succeeded`) and save its signing secret as
`STRIPE_WEBHOOK_SECRET`.
