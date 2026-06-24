# Pharmacy Manager — v2.0 (Electron + SQLite)

This package adds everything that was missing from the previous batch:
**Customers, Returns & Exchanges (Tradeoffs), Reports, Activity Log,
Staff Management UI, bcrypt password hashing, and monthly backups with
automatic 2-year pruning.**

It keeps your existing architecture exactly as you set it up: Electron
main process talking directly to SQLite via the `sqlite3` package, React
+ Vite frontend, IPC bridge through `preload.js`. No FastAPI, no Python,
no Docker.

---

## 1. What you need installed on your dev machine

| Tool | Why |
|---|---|
| Node.js 18+ (you're on Electron 42, Node 20+ recommended) | Runs everything |
| npm | Comes with Node |
| Windows build tools (only if `sqlite3` fails to install) | See note below |

Run once:
```bash
npm install
```

### Important note on `sqlite3`

`sqlite3` is a native module — it needs to either download a prebuilt
binary for your platform or compile from source with node-gyp (which
needs Python + a C++ compiler installed system-wide on Windows). Most
of the time `npm install` just works because npm fetches a prebuilt
binary automatically. If it fails on your machine with errors
mentioning `node-gyp`, `MSBuild`, or `Visual Studio`, the fix is:

```bash
npm install --global windows-build-tools
```
or switch to `better-sqlite3` (also native, but more reliable prebuilt
support) — ask me and I'll port `main.js`/`db/*.js` to it, it's a small
change since all the SQL is plain query strings, not driver-specific
syntax.

I could not verify this install step myself in my own sandbox (no
internet access to npm's registry for native binaries), so please run
`npm install` and `npm run dev:vite` + `npm start` once before relying
on this being friction-free on your machine.

---

## 2. Running in development

Two terminals:
```bash
# Terminal 1
npm run dev:vite

# Terminal 2
npm start
```

Default login: **admin / admin123**

---

## 3. Building the installer

```bash
npm run build
```

This runs `vite build` (produces `dist/`) then `electron-builder`
(produces `release/Pharmacy Manager Setup 1.0.0.exe`). That's the file you
hand to the client - double-click, install, done.

---

## 4. What was fixed in this batch

### Bugs found and fixed (with reasoning, not just patches)

| # | Bug | Where | Fix |
|---|---|---|---|
| 1 | Plaintext password storage | `main.js` users table | Replaced with `bcryptjs` hashing (pure JS, no native compile step, won't break your installer build) |
| 2 | `if (await window.apiEngine.dbAddMedicine(m))` treated `{success:false, error:'...'}` as truthy | `App.jsx` (5 handlers) | All handlers now check `.success` explicitly and `alert()` the real error message instead of silently failing |
| 3 | Login with a deactivated account would crash into a broken-looking session | `App.jsx` | Now explicitly checks for `{error:'ACCOUNT_DEACTIVATED'}` and shows a real message |
| 4 | `currentUser` never stored `user_id` | `App.jsx` | Now captured at login - needed so activity log entries record who did what |
| 5 | Medicine add only sent `vendor_name`, never `vendor_id` | `Inventory.jsx` | Now resolves the real `vendor_id` from the selected vendor name so the FK link is correct, not just a loose string match |
| 6 | Restock form collected `vendorId` but never sent it | `Inventory.jsx` | Now sends both `vendor_id` and `vendor_name` so `stock_log` and vendor reports are accurate |
| 7 | Any return marked the entire bill as `returned`, even a partial return | New `process-tradeoff` handler | Bill status is now recomputed per-line: paid -> partially_returned -> returned, based on actual returned quantities. This also fixes staff-performance and sales reports silently excluding partially-returned sales. |

### New features built

- **Customers** (`Customers.jsx` + IPC handlers) - auto-created when a phone number is entered at checkout, searchable, with full purchase history per customer
- **Returns & Exchanges** (`Tradeoff.jsx` + `process-tradeoff` handler) - look up an invoice, select return quantities per line (validated against what's actually returnable), optionally add replacement items, net amount calculated automatically
- **Reports** (`Reports.jsx`) - Overview (revenue/profit/stock), Sales, Inventory, Staff Performance, Returns & Exchanges, all with date filtering where relevant
- **Activity Log** (`ActivityLog.jsx`, admin-only) - every login, medicine add/update/restock, vendor add/status-change, invoice creation, tradeoff, and staff change is logged with timestamp, user, and details
- **Staff Management** (`StaffManagement.jsx`, admin-only) - admin can add staff with role selection, deactivate/reactivate accounts (the original admin/STF-0001 account is protected from deactivation)
- **Monthly backup + 2-year auto-prune** (`db/backup.js`) - checks daily, backs up once per calendar month, deletes any backup file older than 730 days. No native scheduling package used, so it doesn't add another node-gyp dependency.

### Database schema additions

New tables: `customers`, `tradeoffs`, `tradeoff_items`, `activity_log`,
`stock_log`. Existing tables got new columns: `medicines.vendor_id`
(proper FK, alongside the existing `vendor_name` string),
`medicines.low_stock_alert`, `sales_invoices.subtotal` /
`discount_amount` / `status`, `sales_invoice_lines.quantity_returned`.

All of this is in `db/schema.js` using `CREATE TABLE IF NOT EXISTS`, so
it's safe to drop into an existing database file - it won't wipe data,
it'll just add what's missing on next launch.

---

## 4.5. Rebranding

The app name and copyright were changed from "Ateeq Medical Store" to a
generic name with HUZ copyright, per your request. Everything is now
centralized in one file: **`branding.js`** at the project root.

```js
module.exports = {
  APP_NAME: 'Pharmacy Manager',
  APP_NAME_SHORT: 'Pharmacy Manager',
  COPYRIGHT_HOLDER: 'HUZ',
  COPYRIGHT_LINE: `© ${new Date().getFullYear()} HUZ. All rights reserved.`,
  DB_FILE_PREFIX: 'pharmacy_data',
};
```

To rebrand again later (e.g. white-labeling for a different client),
edit only this file. It's consumed by:
- `main.js` - window title, database filename
- `db/backup.js` - backup filename prefix
- `src/App.jsx` - login screen heading, top banner, copyright footer (shown on both the login screen and the bottom of the sidebar on every authenticated page)

The only places that can't read `branding.js` automatically and need
manual edits if you rename again:
- `index.html` `<title>` tag (static HTML, no build-time variable injection configured)
- `package.json` (`name`, `description`, `author`, and everything under `"build"` for the installer - these are read by `electron-builder` directly, not by your app code at runtime)

Note on the database filename change: old backup files (if any exist
from before this rebrand) used the prefix `backup_ateeq_medical_*.db`.
The pruning logic only checks for the generic `backup_` prefix when
deciding what's eligible for deletion by age, so old files are still
correctly cleaned up after 2 years - nothing needed there. New backups
going forward use `backup_pharmacy_data_*.db`. If you have an existing
live database file named `ateeq_med.db` from before this change, you'll
want to rename it to `pharmacy_data.db` in your `data/` folder, or the
app will create a fresh empty database under the new filename instead
of finding your existing data.

## 5. How this was verified without a real Electron environment

I don't have a real Windows machine or a GUI in my environment, so I
couldn't launch the actual Electron app end-to-end. Here's exactly what
was verified, so you know what's solid vs. what still needs your own
smoke test:

- Every SQL query string in `main.js` was run against the real
  `db/schema.js` file (not a copy) using `sql.js`, a pure-WASM SQLite
  implementation - this caught the partial-return status bug for real,
  with actual query results, not just code review.
- Every JS/JSX file passes `node --check` / Babel transpilation with
  zero syntax errors.
- Every one of the 33 IPC channels in `preload.js` has a matching
  handler in `main.js`, and vice versa - checked programmatically, not
  by eye.
- `main.js` itself loads and runs with mocked `electron`/`sqlite3`
  modules - confirmed it connects, seeds the admin account, creates the
  window, and starts the backup scheduler without throwing.
- Every React component renders with a fully mocked `window.apiEngine`
  using `react-test-renderer`, including clicking through all 9 sidebar
  nav items (POS, Inventory, Returns, Vendors, Customers, Reports, Staff,
  Activity Log, Logout) from a real authenticated session driven by an
  actual form submit, not just imported in isolation.

What was NOT verified: the real `sqlite3` native module actually
compiling/installing on your machine, the real Electron window opening,
real SQLite file I/O, and the actual `electron-builder` installer build
succeeding end to end. Please run through the dev flow once before
considering this done. If anything breaks at that layer, send the exact
error and it can be fixed from there.
