# Pocket Ledger

A free money app for you and your friends. Split trips and bills, settle up in the fewest payments, scan restaurant bills, and track your own spending, all in one phone-first app that keeps working offline. Made for INR and UPI.

<p>
  <img src="public/landing/home.webp" width="200" alt="Home" />
  <img src="public/landing/settle.webp" width="200" alt="Settle up plan" />
  <img src="public/landing/people.webp" width="200" alt="People" />
  <img src="public/landing/trip.webp" width="200" alt="Trip summary" />
</p>

## Features

- **Split any way.** Equal, shares, percent, exact amounts, or item by item from a scanned bill. Odd paise stay with the payer, so nobody owes ₹0.01.
- **Smart settle up.** For every group, the app works out the fewest payments that clear everyone, and shows what each person paid, their share and what is left.
- **Trips.** Trip mode files new expenses under the trip, and a trip can be kept out of your monthly spending. Summaries by day, person and category.
- **Friends.** Sign up with your mobile number, then find friends by name, username, number or from your phone's contacts. Shared expenses appear on their phone too.
- **Notifications that are not annoying.** Expense, payment, reminder, friend and weekly alerts can each be turned off. Quiet hours at night, at most one reminder a day per friend, and bursts are bundled.
- **UPI built in.** Friends see your UPI QR with the amount filled in and can pay from any UPI app.
- **Bill scanner.** Reads the bill on your phone, even offline, and splits GST and service charge fairly.
- **Your own money.** Budgets, insights, recurring bills, a monthly recap, CSV export and backups.
- **Offline and private.** Everything works in airplane mode and syncs later. PIN lock, no ads, and an account is optional.
- **Admin dashboard.** Signups, active users, syncs, notifications and database storage, visible only to the admin number.

## How settling up works

Each person's balance in a group is what they paid, minus their share, plus what they have paid back, minus what they received. The app then finds groups of people whose balances cancel out and settles each group inside itself, which gives the fewest payments possible (exact for up to 16 people with a balance, a close greedy plan above that). If C owes B and B owes A, C simply pays A. Every phone computes the same plan from the same data, so everyone sees the same instructions. You can turn this off per group to pay people back directly.

## Built with

Next.js 16 and React 19, Tailwind CSS 4, Motion, Dexie (IndexedDB) on the phone, MongoDB on the server, Web Push for notifications, Serwist for the offline service worker and Tesseract.js for on-device bill reading. Money is stored as whole paise everywhere.

## Run it

```bash
npm install
npm run dev
npm test
```

Create `.env.local`:

```
MONGODB_URI=mongodb+srv://USER:PASSWORD@cluster.mongodb.net/
MONGODB_DB=ledger
NEXT_PUBLIC_VAPID_PUBLIC_KEY=...
VAPID_PRIVATE_KEY=...
VAPID_SUBJECT=mailto:you@example.com
CRON_SECRET=any-long-random-string
ADMIN_PHONE=9876543210
```

Generate the push keys with `npx web-push generate-vapid-keys`. Without `MONGODB_URI` the app still works on its own, just without accounts. `ADMIN_PHONE` is the mobile number whose account can open `/admin`. `MONGODB_STORAGE_LIMIT_MB` (default 512) sets the storage bar on the admin page.

The landing page lives at `/welcome`. First-time visitors in a browser are sent there, while the installed app always opens straight into the ledger.

## Deploy

**Vercel:** import the repo, add the variables above, and allow `0.0.0.0/0` in Atlas Network Access. `vercel.json` runs the weekly summary every Sunday morning.

**Your own server:** `npm ci && npm run build && npm start` behind HTTPS, add the server's IP to Atlas, and call the weekly summary from cron:

```
0 5 * * 0 curl -s -H "Authorization: Bearer $CRON_SECRET" https://your.domain/api/cron/weekly
```

## Install on a phone

- **iPhone:** open the site in Safari, tap Share, then Add to Home Screen. Notifications need iOS 16.4 or later and only work from the Home Screen app.
- **Android:** open in Chrome and tap Install app.
