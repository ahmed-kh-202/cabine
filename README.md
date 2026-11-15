<div align="center">
  <img src="public/cabine-logo.png" alt="CABINE" width="320" />

  <h3>إصلاح فوري و ضمان شامل · في خدمتكم على مدار الساعة</h3>
  <p>☎ <a href="tel:+21651237916">+216 51 23 79 16</a> · <a href="https://wa.me/21651237916">WhatsApp</a></p>
</div>

# CABINE — موقع الحجز ولوحة تحكم الورشة

Web app for the **CABINE** phone-repair shop (Gabès, Tunisia):

- **Front office (public, AR / FR):** customers pick their phone and the fault, see an estimated price in TND, book a time slot and get a tracking code (`FIX-TN-XXXXXXXX`) to follow the repair.
- **Back office (staff login):** repairs (list + kanban), calendar, spare-parts inventory, customers (CRM), technicians, reports, settings, 80 mm thermal receipt, and customer messages via WhatsApp / SMS.

Services: صيانة مختلف الأجهزة · تبديل بطاريات · إصلاح مخارج الشحن · حل مشاكل البرمجيات.

## Stack

React 19 · TypeScript · Vite · Tailwind CSS v4 · Zustand · Firebase (Auth, Firestore named database, Cloud Functions, Hosting).

## Run locally

Prerequisite: Node.js 20+.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build in dist/
npm run lint       # type-check (tsc --noEmit)
```

## Firebase

- Project: `firehermse-app`, Firestore database `ai-studio-563749aa-814b-4fa0-9fba-c3ad5f76d42f` (see `src/firebaseConfig.ts`).
  The web config in that file is public by design; security comes from `firestore.rules` + Auth.
- `firestore.rules` — the public can only **create** a booking (validated fields). Reading bookings (names / phone numbers) is restricted to whitelisted admins and technicians (`admins/{email}`).
  Public helpers without personal data: `bookedSlots/{id}` (date + time, for slot availability) and `bookingStatus/{id}` (tracking by code: status, device, price, timeline).
- `functions/` — callable functions for creating admin / technician accounts (Admin SDK).

Deploying (only when the owner approves):

```bash
firebase deploy --only firestore:rules
npm run build && firebase deploy --only hosting
firebase deploy --only functions
```

## Customer messages (WhatsApp / SMS)

There is no SMS gateway account yet. From a repair card, staff open WhatsApp (`https://wa.me/216…`) or the phone's SMS app with the message already filled from the templates in **Settings**. A real SMS provider can be added later as an extra channel in `src/lib/notify.ts` (e.g. a `sendSms` Cloud Function).

## Maintenance scripts

`seed_real_data.ts`, `seed_inventory_from_json.ts`, `update_sell_prices.ts` sign in as an admin. Credentials are read from environment variables — copy `.env.example` to `.env` and fill in `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`. Never commit passwords.

```bash
npx tsx seed_inventory_from_json.ts
```
