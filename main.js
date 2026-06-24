const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const { SCHEMA_STATEMENTS } = require('./db/schema');
const { hashPassword, verifyPassword } = require('./db/auth');
const { generateSimpleId, generateBillId, generateTradeoffId } = require('./db/idGenerator');
const { startBackupScheduler, runMonthlyBackupIfNeeded, pruneOldBackups } = require('./db/backup');
const { APP_NAME, DB_FILE_PREFIX } = require('./branding');

let mainWindow;
let db;

// ── Paths ──────────────────────────────────────────────────────────────
// In production these live under the OS-managed userData folder so they
// survive app updates and aren't wiped by the installer; in dev mode they
// sit alongside the source for convenience.
const USER_DATA_DIR = app.getPath('userData');
const DB_PATH = app.isPackaged
    ? path.join(USER_DATA_DIR, 'data', `${DB_FILE_PREFIX}.db`)
    : path.join(__dirname, 'data', `${DB_FILE_PREFIX}.db`);
const BACKUP_DIR = app.isPackaged
    ? path.join(USER_DATA_DIR, 'backups')
    : path.join(__dirname, 'backups');
const BILLS_PDF_DIR = app.isPackaged
    ? path.join(USER_DATA_DIR, 'bills_pdf')
    : path.join(__dirname, 'bills_pdf');

const fs = require('fs');
[path.dirname(DB_PATH), BACKUP_DIR, BILLS_PDF_DIR].forEach(d => {
    if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
});

// ── Helper: promise wrappers around sqlite3's callback API ──────────────
function dbRun(query, params = []) {
    return new Promise((resolve, reject) => {
        db.run(query, params, function (err) {
            if (err) reject(err); else resolve(this); // `this.lastID` / `this.changes`
        });
    });
}
function dbGet(query, params = []) {
    return new Promise((resolve, reject) => {
        db.get(query, params, (err, row) => { if (err) reject(err); else resolve(row); });
    });
}
function dbAll(query, params = []) {
    return new Promise((resolve, reject) => {
        db.all(query, params, (err, rows) => { if (err) reject(err); else resolve(rows); });
    });
}

async function logActivity(userId, username, action, details) {
    try {
        await dbRun(
            `INSERT INTO activity_log (user_id, username, action, details) VALUES (?, ?, ?, ?)`,
            [userId, username, action, details]
        );
    } catch (err) {
        // Activity logging must never crash the calling operation.
        console.error('[ACTIVITY LOG] Failed to write entry:', err.message);
    }
}

// ── DB bootstrap ──────────────────────────────────────────────────────
function initializeDatabase() {
    return new Promise((resolve, reject) => {
        db = new sqlite3.Database(DB_PATH, (err) => {
            if (err) { reject(err); return; }
            console.log('[DB] Connected to', DB_PATH);

            db.serialize(() => {
                db.run('PRAGMA foreign_keys = ON;');
                SCHEMA_STATEMENTS.forEach(stmt => db.run(stmt));

                db.get('SELECT COUNT(*) as cnt FROM users', [], (err2, row) => {
                    if (err2) { reject(err2); return; }
                    if (row.cnt === 0) {
                        const hashedDefault = hashPassword('admin123');
                        db.run(
                            `INSERT INTO users (user_id, username, password_hash, full_name, role, status, q1, q2, q3, created_by)
                             VALUES ('STF-0001', 'admin', ?, 'SYSTEM ADMIN', 'admin', 'active', 'SINDH', 'CAT', 'MAV', 'SYSTEM')`,
                            [hashedDefault],
                            (err3) => {
                                if (err3) { reject(err3); return; }
                                console.log('[SEEDING] Default admin created: admin / admin123');
                                resolve();
                            }
                        );
                    } else {
                        resolve();
                    }
                });
            });
        });
    });
}

// ── Window ────────────────────────────────────────────────────────────
function createDesktopWindow() {
    mainWindow = new BrowserWindow({
        width: 1280, height: 800, minWidth: 1024, minHeight: 600,
        title: APP_NAME,
        backgroundColor: '#F1F5F9',
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
        },
    });
   
    const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

    if (isDev) {
        loadDevURLWithRetry();
    } else {
        mainWindow.loadFile(path.join(__dirname, 'dist/index.html'));
    }
    mainWindow.setMenuBarVisibility(false);

    mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription, validatedURL) => {
        console.error(`[did-fail-load] ${validatedURL} -> code ${errorCode}: ${errorDescription}`);
    });
    mainWindow.webContents.on('console-message', (event, level, message, line, sourceId) => {
        // Surfaces errors thrown inside the React app (e.g. a crash during
        // first render) in this terminal, not just in DevTools - useful
        // since DevTools has to be opened manually with Ctrl+Shift+I.
        if (level >= 2) console.error(`[renderer console] ${message} (${sourceId}:${line})`);
    });
}

// Vite's dev server can take a moment to come up, and if it isn't ready yet
// (or isn't running at all), loadURL() fails silently with no visible error
// in the window - just a blank gray screen with nothing in the terminal.
// This retries a few times with visible console feedback, and shows a real
// error page in the window itself if it never connects, instead of leaving
// the user staring at nothing with no idea what went wrong.
function loadDevURLWithRetry(attempt = 1, maxAttempts = 10) {
    const devUrl = 'http://localhost:5173';
    console.log(`[DEV] Attempting to load ${devUrl} (attempt ${attempt}/${maxAttempts})...`);

    mainWindow.loadURL(devUrl).catch((err) => {
        console.error(`[DEV] Failed to load ${devUrl}: ${err.message}`);
        if (attempt < maxAttempts) {
            setTimeout(() => loadDevURLWithRetry(attempt + 1, maxAttempts), 1000);
        } else {
            console.error('[DEV] Giving up after max attempts. Is "npm run dev:vite" running in another terminal?');
            mainWindow.loadURL(`data:text/html,
                <body style="font-family:sans-serif;padding:40px;background:#1e293b;color:#f1f5f9">
                    <h2>Could not connect to the Vite dev server</h2>
                    <p>Tried <code>${devUrl}</code> ${maxAttempts} times and failed.</p>
                    <p>Make sure <code>npm run dev:vite</code> is running in a separate terminal
                    BEFORE you run <code>npm start</code>, and that nothing else is using port 5173.</p>
                </body>`);
        }
    });
}

app.whenReady().then(async () => {
    await initializeDatabase();
    createDesktopWindow();
    startBackupScheduler(DB_PATH, BACKUP_DIR);
});

app.on('window-all-closed', () => {
    if (db) db.close();
    app.quit();
});

// =========================================================================
// AUTH
// =========================================================================

ipcMain.handle('authenticate-user', async (event, { username, password }) => {
    const row = await dbGet(
        `SELECT user_id, username, password_hash, full_name, role, status FROM users WHERE LOWER(username) = LOWER(?)`,
        [username]
    );
    if (!row) return null;
    if (row.status !== 'active') return { error: 'ACCOUNT_DEACTIVATED' };
    if (!verifyPassword(password, row.password_hash)) return null;

    await logActivity(row.user_id, row.username, 'LOGIN', `User ${row.username} logged in.`);
    return {
        user_id: row.user_id,
        username: row.username,
        full_name: row.full_name,
        role: row.role,
    };
});

ipcMain.handle('register-user', async (event, user) => {
    const existing = await dbGet(`SELECT user_id FROM users WHERE LOWER(username) = LOWER(?)`, [user.username]);
    if (existing) return { success: false, error: 'Username already taken.' };

    const userId = await generateSimpleId(db, 'users', 'user_id', 'STF');
    const hashed = hashPassword(user.password);
    await dbRun(
        `INSERT INTO users (user_id, username, password_hash, full_name, role, status, q1, q2, q3, created_by)
         VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?, ?)`,
        [userId, user.username.trim().toLowerCase(), hashed, user.fullName.toUpperCase().trim(),
         user.role, user.q1, user.q2, user.q3, user.created_by || 'SELF-REGISTERED']
    );
    await logActivity(userId, user.username, 'STAFF_CREATE', `New staff account created: ${user.username} (${user.role})`);
    return { success: true, user_id: userId };
});

ipcMain.handle('lookup-user-questions', async (event, username) => {
    const row = await dbGet(`SELECT q1, q2, q3 FROM users WHERE LOWER(username) = LOWER(?)`, [username]);
    return row || null;
});

ipcMain.handle('reset-user-password', async (event, { username, q1, q2, q3, newPassword }) => {
    const row = await dbGet(`SELECT * FROM users WHERE LOWER(username) = LOWER(?)`, [username]);
    if (!row) return { success: false, reason: 'User not found' };

    if (row.q1 === q1 && row.q2 === q2 && row.q3 === q3) {
        const newHash = hashPassword(newPassword);
        await dbRun(`UPDATE users SET password_hash = ? WHERE LOWER(username) = LOWER(?)`, [newHash, username]);
        await logActivity(row.user_id, row.username, 'PASSWORD_RESET', 'Password reset via security questions.');
        return { success: true };
    }
    return { success: false, reason: 'Security clearance validation failed' };
});

ipcMain.handle('list-staff', async () => {
    return dbAll(`SELECT user_id, username, full_name, role, status, created_date, created_by FROM users ORDER BY user_id ASC`);
});

ipcMain.handle('update-staff-status', async (event, { user_id, status, actorUserId, actorUsername }) => {
    if (user_id === 'STF-0001' && status === 'inactive') {
        return { success: false, error: 'The master administrator account cannot be deactivated.' };
    }
    await dbRun(`UPDATE users SET status = ? WHERE user_id = ?`, [status, user_id]);
    await logActivity(actorUserId, actorUsername, 'STAFF_UPDATE', `Set status of ${user_id} to ${status}.`);
    return { success: true };
});

// =========================================================================
// MEDICINES
// =========================================================================

ipcMain.handle('get-medicines', async () => {
    return dbAll(`SELECT * FROM medicines ORDER BY name ASC`);
});

ipcMain.handle('search-medicines', async (event, query) => {
    return dbAll(
        `SELECT * FROM medicines WHERE UPPER(name) LIKE ? AND status = 'active' ORDER BY name ASC`,
        [`%${query.toUpperCase().trim()}%`]
    );
});

ipcMain.handle('add-medicine', async (event, med) => {
    const cleanName = med.name.toUpperCase().trim();
    const existing = await dbGet(`SELECT medicine_id FROM medicines WHERE name = ?`, [cleanName]);
    if (existing) {
        return { success: false, error: `'${cleanName}' already exists. Use Restock instead.` };
    }

    const medicineId = await generateSimpleId(db, 'medicines', 'medicine_id', 'MED');
    await dbRun(
        `INSERT INTO medicines (medicine_id, name, category, quantity, buy_price, retail_price, wholesale_price, discount_percent, vendor_id, vendor_name, low_stock_alert, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
        [medicineId, cleanName, (med.category || 'GENERAL').toUpperCase().trim(), med.quantity || 0,
         med.buy_price, med.retail_price, med.wholesale_price, med.discount_percent || 0,
         med.vendor_id || null, med.vendor_name || null, med.low_stock_alert || 10]
    );
    await logActivity(med.actorUserId, med.actorUsername, 'MEDICINE_ADD', `Added medicine ${medicineId} (${cleanName}).`);
    return { success: true, medicine_id: medicineId };
});

ipcMain.handle('update-medicine', async (event, med) => {
    const existing = await dbGet(`SELECT medicine_id FROM medicines WHERE medicine_id = ?`, [med.medicine_id]);
    if (!existing) return { success: false, error: 'Medicine not found.' };

    await dbRun(
        `UPDATE medicines SET name = ?, category = ?, retail_price = ?, wholesale_price = ?, discount_percent = ?, low_stock_alert = ?, status = ?
         WHERE medicine_id = ?`,
        [med.name.toUpperCase().trim(), (med.category || 'GENERAL').toUpperCase().trim(), med.retail_price,
         med.wholesale_price, med.discount_percent, med.low_stock_alert || 10, med.status, med.medicine_id]
    );
    await logActivity(med.actorUserId, med.actorUsername, 'MEDICINE_UPDATE', `Updated medicine ${med.medicine_id}.`);
    return { success: true };
});

ipcMain.handle('restock-medicine', async (event, { name, qty, cost, vendor_id, vendor_name, actorUserId, actorUsername }) => {
    const cleanName = name.toUpperCase().trim();
    const med = await dbGet(`SELECT medicine_id, quantity FROM medicines WHERE name = ?`, [cleanName]);
    if (!med) return { success: false, error: `Medicine '${cleanName}' not found. Add it first.` };

    await dbRun(
        `UPDATE medicines SET quantity = quantity + ?, buy_price = ?, vendor_id = COALESCE(?, vendor_id), vendor_name = COALESCE(?, vendor_name) WHERE medicine_id = ?`,
        [qty, cost, vendor_id || null, vendor_name || null, med.medicine_id]
    );
    await dbRun(
        `INSERT INTO stock_log (medicine_id, medicine_name, change_qty, reason, vendor_id, buy_price, added_by)
         VALUES (?, ?, ?, 'RESTOCK', ?, ?, ?)`,
        [med.medicine_id, cleanName, qty, vendor_id || null, cost, actorUsername]
    );
    await logActivity(actorUserId, actorUsername, 'MEDICINE_RESTOCK', `Restocked ${cleanName}: +${qty} units.`);
    return { success: true, new_quantity: med.quantity + qty };
});

ipcMain.handle('get-low-stock', async () => {
    return dbAll(`SELECT * FROM medicines WHERE quantity <= low_stock_alert AND status = 'active' ORDER BY quantity ASC`);
});

// =========================================================================
// VENDORS
// =========================================================================

ipcMain.handle('get-vendors', async () => {
    return dbAll(`SELECT * FROM vendors ORDER BY name ASC`);
});

ipcMain.handle('add-vendor', async (event, vendor) => {
    const cleanName = vendor.name.toUpperCase().trim();
    const existing = await dbGet(`SELECT vendor_id FROM vendors WHERE name = ?`, [cleanName]);
    if (existing) return { success: false, error: `Vendor '${cleanName}' already registered.` };

    const vendorId = await generateSimpleId(db, 'vendors', 'vendor_id', 'VEN');
    await dbRun(
        `INSERT INTO vendors (vendor_id, name, contact, address, status) VALUES (?, ?, ?, ?, 'active')`,
        [vendorId, cleanName, vendor.contact || '', vendor.address || '']
    );
    await logActivity(vendor.actorUserId, vendor.actorUsername, 'VENDOR_ADD', `Registered vendor ${vendorId} (${cleanName}).`);
    return { success: true, vendor_id: vendorId };
});

// Soft-deactivate only - vendors are referenced by stock_log/medicines via FK,
// so a hard DELETE would either fail outright or silently orphan history.
ipcMain.handle('update-vendor-status', async (event, { id, status, actorUserId, actorUsername }) => {
    await dbRun(`UPDATE vendors SET status = ? WHERE vendor_id = ?`, [status, id]);
    await logActivity(actorUserId, actorUsername, 'VENDOR_STATUS', `Set vendor ${id} status to ${status}.`);
    return { success: true };
});

ipcMain.handle('get-vendor-report', async (event, { vendor_id, date_from, date_to }) => {
    let query = `SELECT * FROM stock_log WHERE vendor_id = ?`;
    const params = [vendor_id];
    if (date_from) { query += ` AND date >= ?`; params.push(date_from); }
    if (date_to) { query += ` AND date <= ?`; params.push(date_to); }
    query += ` ORDER BY date DESC`;

    const rows = await dbAll(query, params);
    const totalSpend = rows.reduce((sum, r) => sum + (r.change_qty * r.buy_price), 0);
    return { vendor_id, total_spend: Math.round(totalSpend * 100) / 100, history: rows };
});

// =========================================================================
// CUSTOMERS
// =========================================================================

ipcMain.handle('get-customers', async () => {
    return dbAll(`SELECT * FROM customers ORDER BY name ASC`);
});

ipcMain.handle('find-or-create-customer', async (event, { name, phone, address }) => {
    const cleanName = (name || 'WALK-IN').toUpperCase().trim();
    if (!phone) return { customer_id: null, name: cleanName }; // true walk-in, no record needed

    const existing = await dbGet(`SELECT customer_id, name FROM customers WHERE phone = ?`, [phone.trim()]);
    if (existing) return { customer_id: existing.customer_id, name: existing.name };

    const customerId = await generateSimpleId(db, 'customers', 'customer_id', 'CUST');
    await dbRun(
        `INSERT INTO customers (customer_id, name, phone, address) VALUES (?, ?, ?, ?)`,
        [customerId, cleanName, phone.trim(), (address || '').toUpperCase().trim()]
    );
    return { customer_id: customerId, name: cleanName };
});

ipcMain.handle('get-customer-bills', async (event, customer_id) => {
    return dbAll(`SELECT * FROM sales_invoices WHERE customer_id = ? ORDER BY created_at DESC`, [customer_id]);
});

// =========================================================================
// BILLING (POS checkout)
// =========================================================================

ipcMain.handle('commit-sale-transaction', async (event, payload) => {
    // Resolve/create the customer record first if a phone number was given.
    let customerId = null;
    let customerName = (payload.customer_name || 'WALK-IN').toUpperCase().trim();
    if (payload.customer_phone) {
        const existing = await dbGet(`SELECT customer_id, name FROM customers WHERE phone = ?`, [payload.customer_phone.trim()]);
        if (existing) {
            customerId = existing.customer_id;
            customerName = existing.name;
        } else {
            customerId = await generateSimpleId(db, 'customers', 'customer_id', 'CUST');
            await dbRun(
                `INSERT INTO customers (customer_id, name, phone) VALUES (?, ?, ?)`,
                [customerId, customerName, payload.customer_phone.trim()]
            );
        }
    }

    // Validate stock BEFORE writing anything, so a mid-batch failure can't
    // leave some lines committed and others not.
    for (const item of payload.items_sold) {
        const med = await dbGet(`SELECT quantity, status, name FROM medicines WHERE medicine_id = ?`, [item.medicine_id]);
        if (!med) return { success: false, error: `Medicine ${item.medicine_id} not found.` };
        if (med.status !== 'active') return { success: false, error: `'${med.name}' is deactivated and cannot be sold.` };
        if (med.quantity < item.quantity) {
            return { success: false, error: `Insufficient stock for '${med.name}'. Available: ${med.quantity}, requested: ${item.quantity}.` };
        }
    }

    const invoiceId = await generateBillId(db, payload.bill_type);

    let subtotal = 0, discountTotal = 0;
    const lineRows = payload.items_sold.map(item => {
        const gross = item.unit_price * item.quantity;
        const disc = gross * (item.discount_percent / 100);
        subtotal += gross;
        discountTotal += disc;
        return { ...item, line_total: Math.round((gross - disc) * 100) / 100 };
    });
    const grandTotal = Math.round((subtotal - discountTotal) * 100) / 100;

    try {
        await dbRun('BEGIN TRANSACTION');

        await dbRun(
            `INSERT INTO sales_invoices (invoice_id, customer_id, customer_name, customer_phone, bill_type, sold_by_username, created_at, subtotal, discount_amount, grand_total, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'paid')`,
            [invoiceId, customerId, customerName, payload.customer_phone || null, payload.bill_type,
             payload.sold_by_username, payload.created_at, Math.round(subtotal * 100) / 100,
             Math.round(discountTotal * 100) / 100, grandTotal]
        );

        for (const line of lineRows) {
            await dbRun(
                `INSERT INTO sales_invoice_lines (invoice_id, medicine_id, name, quantity_sold, unit_price, discount_percent, line_total)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [invoiceId, line.medicine_id, line.name, line.quantity, line.unit_price, line.discount_percent, line.line_total]
            );
            await dbRun(`UPDATE medicines SET quantity = quantity - ? WHERE medicine_id = ?`, [line.quantity, line.medicine_id]);
        }

        await dbRun('COMMIT');
    } catch (err) {
        await dbRun('ROLLBACK').catch(() => {});
        return { success: false, error: `Transaction failed: ${err.message}` };
    }

    await logActivity(
        payload.actorUserId, payload.sold_by_username, 'INVOICE_CREATE',
        `Created invoice ${invoiceId} for ${customerName}. Total: Rs. ${grandTotal}`
    );

    return { success: true, invoiceId, subtotal, discountTotal, grandTotal };
});

ipcMain.handle('get-bills', async () => {
    return dbAll(`SELECT * FROM sales_invoices ORDER BY created_at DESC`);
});

ipcMain.handle('get-bill-details', async (event, invoice_id) => {
    const header = await dbGet(`SELECT * FROM sales_invoices WHERE invoice_id = ?`, [invoice_id]);
    if (!header) return null;
    const lines = await dbAll(`SELECT * FROM sales_invoice_lines WHERE invoice_id = ?`, [invoice_id]);
    return { header, lines };
});

// =========================================================================
// TRADEOFFS (Returns & Exchanges)
// =========================================================================

ipcMain.handle('process-tradeoff', async (event, data) => {
    const { original_invoice_id, return_items, new_purchase_items, actorUserId, actorUsername } = data;

    const originalBill = await dbGet(`SELECT * FROM sales_invoices WHERE invoice_id = ?`, [original_invoice_id]);
    if (!originalBill) return { success: false, error: `Original invoice '${original_invoice_id}' not found.` };

    let returnCredit = 0, newPurchaseTotal = 0;
    const tradeoffLineRows = [];

    // Validate every return line against what was actually sold and not
    // already returned.
    for (const ret of (return_items || [])) {
        const line = await dbGet(
            `SELECT quantity_sold, quantity_returned, unit_price, discount_percent, name FROM sales_invoice_lines
             WHERE invoice_id = ? AND medicine_id = ?`,
            [original_invoice_id, ret.medicine_id]
        );
        if (!line) return { success: false, error: `Item ${ret.medicine_id} was not part of invoice ${original_invoice_id}.` };

        const remainingReturnable = line.quantity_sold - line.quantity_returned;
        if (ret.quantity > remainingReturnable) {
            return { success: false, error: `Cannot return ${ret.quantity} of '${line.name}' - only ${remainingReturnable} unit(s) eligible for return.` };
        }

        const credit = line.unit_price * ret.quantity * (1 - (line.discount_percent || 0) / 100);
        returnCredit += credit;
        tradeoffLineRows.push({ type: 'return', medicine_id: ret.medicine_id, name: line.name, quantity: ret.quantity, unit_price: line.unit_price });
    }

    // Validate new purchase items against live stock.
    for (const pur of (new_purchase_items || [])) {
        const med = await dbGet(`SELECT name, quantity, retail_price, wholesale_price, status FROM medicines WHERE medicine_id = ?`, [pur.medicine_id]);
        if (!med) return { success: false, error: `Replacement item ${pur.medicine_id} does not exist.` };
        if (med.status !== 'active') return { success: false, error: `'${med.name}' is deactivated.` };
        if (med.quantity < pur.quantity) return { success: false, error: `Insufficient stock for '${med.name}'. Available: ${med.quantity}.` };

        const price = originalBill.bill_type === 'wholesale' ? med.wholesale_price : med.retail_price;
        newPurchaseTotal += price * pur.quantity;
        tradeoffLineRows.push({ type: 'new_purchase', medicine_id: pur.medicine_id, name: med.name, quantity: pur.quantity, unit_price: price });
    }

    const tradeoffId = await generateTradeoffId(db);
    const netAmount = Math.round((newPurchaseTotal - returnCredit) * 100) / 100;

    try {
        await dbRun('BEGIN TRANSACTION');

        // Parent row first - children below reference it via FK.
        await dbRun(
            `INSERT INTO tradeoffs (tradeoff_id, original_invoice_id, customer_id, customer_name, cashier_username, created_at, return_credit, new_purchase_total, net_amount, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed')`,
            [tradeoffId, original_invoice_id, originalBill.customer_id, originalBill.customer_name, actorUsername,
             new Date().toISOString().replace('T', ' ').substring(0, 19),
             Math.round(returnCredit * 100) / 100, Math.round(newPurchaseTotal * 100) / 100, netAmount]
        );

        for (const row of tradeoffLineRows) {
            await dbRun(
                `INSERT INTO tradeoff_items (tradeoff_id, medicine_id, medicine_name, quantity, unit_price, item_type)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [tradeoffId, row.medicine_id, row.name, row.quantity, row.unit_price, row.type]
            );
            if (row.type === 'return') {
                await dbRun(`UPDATE medicines SET quantity = quantity + ? WHERE medicine_id = ?`, [row.quantity, row.medicine_id]);
                await dbRun(
                    `UPDATE sales_invoice_lines SET quantity_returned = quantity_returned + ? WHERE invoice_id = ? AND medicine_id = ?`,
                    [row.quantity, original_invoice_id, row.medicine_id]
                );
            } else {
                await dbRun(`UPDATE medicines SET quantity = quantity - ? WHERE medicine_id = ?`, [row.quantity, row.medicine_id]);
            }
        }

        // Recompute the original bill's status from its actual line state,
        // rather than assuming "any return = fully returned". A bill only
        // becomes 'returned' once every unit on every line has come back;
        // any return short of that is 'partially_returned'.
        const outstanding = await dbGet(
            `SELECT COUNT(*) as cnt FROM sales_invoice_lines WHERE invoice_id = ? AND quantity_returned < quantity_sold`,
            [original_invoice_id]
        );
        const anyReturned = await dbGet(
            `SELECT COUNT(*) as cnt FROM sales_invoice_lines WHERE invoice_id = ? AND quantity_returned > 0`,
            [original_invoice_id]
        );
        let newStatus = 'paid';
        if (anyReturned.cnt > 0) {
            newStatus = outstanding.cnt > 0 ? 'partially_returned' : 'returned';
        }
        await dbRun(`UPDATE sales_invoices SET status = ? WHERE invoice_id = ?`, [newStatus, original_invoice_id]);

        await dbRun('COMMIT');
    } catch (err) {
        await dbRun('ROLLBACK').catch(() => {});
        return { success: false, error: `Tradeoff failed: ${err.message}` };
    }

    await logActivity(
        actorUserId, actorUsername, 'TRADEOFF',
        `Processed tradeoff ${tradeoffId} on invoice ${original_invoice_id}. Net: Rs. ${netAmount}`
    );

    return {
        success: true, tradeoff_id: tradeoffId,
        return_credit: Math.round(returnCredit * 100) / 100,
        new_purchase_total: Math.round(newPurchaseTotal * 100) / 100,
        net_amount: netAmount,
    };
});

ipcMain.handle('get-tradeoffs', async () => {
    return dbAll(`SELECT * FROM tradeoffs ORDER BY created_at DESC`);
});

ipcMain.handle('get-invoice-for-return', async (event, invoice_id) => {
    const header = await dbGet(`SELECT * FROM sales_invoices WHERE invoice_id = ?`, [invoice_id]);
    if (!header) return null;
    const lines = await dbAll(
        `SELECT *, (quantity_sold - quantity_returned) as quantity_returnable FROM sales_invoice_lines WHERE invoice_id = ?`,
        [invoice_id]
    );
    return { header, lines };
});

// =========================================================================
// REPORTS
// =========================================================================

ipcMain.handle('get-dashboard-summary', async (event, { date_from, date_to } = {}) => {
    let whereBills = `WHERE status != 'void'`;
    const params = [];
    if (date_from) { whereBills += ` AND created_at >= ?`; params.push(date_from); }
    if (date_to) { whereBills += ` AND created_at <= ?`; params.push(date_to); }

    const sales = await dbGet(
        `SELECT SUM(subtotal) as gross, SUM(discount_amount) as disc, SUM(grand_total) as net FROM sales_invoices ${whereBills}`,
        params
    );

    const profitRows = await dbAll(
        `SELECT sil.quantity_sold, sil.line_total, m.buy_price
         FROM sales_invoice_lines sil
         JOIN sales_invoices si ON sil.invoice_id = si.invoice_id
         JOIN medicines m ON sil.medicine_id = m.medicine_id
         ${whereBills.replace('status', 'si.status')}`,
        params
    );
    let totalCost = 0;
    for (const row of profitRows) totalCost += row.quantity_sold * (row.buy_price || 0);

    const netSales = sales.net || 0;
    const trueProfit = Math.round((netSales - totalCost) * 100) / 100;

    const inventory = await dbGet(`SELECT COUNT(*) as lines, SUM(quantity) as units FROM medicines WHERE status = 'active'`);
    const lowStock = await dbGet(`SELECT COUNT(*) as cnt FROM medicines WHERE quantity <= low_stock_alert AND status = 'active'`);

    return {
        gross_revenue: Math.round((sales.gross || 0) * 100) / 100,
        total_discounts: Math.round((sales.disc || 0) * 100) / 100,
        net_revenue: Math.round(netSales * 100) / 100,
        true_profit: trueProfit,
        total_medicine_lines: inventory.lines || 0,
        total_stock_units: inventory.units || 0,
        low_stock_count: lowStock.cnt || 0,
    };
});

ipcMain.handle('get-staff-performance', async () => {
    const rows = await dbAll(
        `SELECT sold_by_username, COUNT(invoice_id) as total_invoices, SUM(grand_total) as total_sales
         FROM sales_invoices WHERE status IN ('paid', 'partially_returned') GROUP BY sold_by_username ORDER BY total_sales DESC`
    );
    return rows.map(r => ({
        username: r.sold_by_username,
        total_invoices: r.total_invoices,
        total_sales: Math.round((r.total_sales || 0) * 100) / 100,
    }));
});

ipcMain.handle('get-sales-report', async (event, { date_from, date_to } = {}) => {
    let query = `SELECT * FROM sales_invoices WHERE status != 'void'`;
    const params = [];
    if (date_from) { query += ` AND created_at >= ?`; params.push(date_from); }
    if (date_to) { query += ` AND created_at <= ?`; params.push(date_to); }
    query += ` ORDER BY created_at DESC`;
    return dbAll(query, params);
});

ipcMain.handle('get-inventory-report', async () => {
    const all = await dbAll(`SELECT * FROM medicines ORDER BY name ASC`);
    const lowStock = all.filter(m => m.quantity <= m.low_stock_alert && m.status === 'active');
    return { medicines: all, low_stock: lowStock };
});

ipcMain.handle('get-tradeoff-report', async (event, { date_from, date_to } = {}) => {
    let query = `SELECT * FROM tradeoffs`;
    const params = [];
    if (date_from) { query += ` WHERE created_at >= ?`; params.push(date_from); }
    if (date_to) { query += `${params.length ? ' AND' : ' WHERE'} created_at <= ?`; params.push(date_to); }
    query += ` ORDER BY created_at DESC`;
    return dbAll(query, params);
});

// =========================================================================
// ACTIVITY LOG
// =========================================================================

ipcMain.handle('get-activity-log', async (event, limit = 200) => {
    return dbAll(`SELECT * FROM activity_log ORDER BY timestamp DESC LIMIT ?`, [limit]);
});

// =========================================================================
// BACKUP (manual trigger from UI, in addition to the automatic scheduler)
// =========================================================================

ipcMain.handle('trigger-manual-backup', async () => {
    const result = runMonthlyBackupIfNeeded(DB_PATH, BACKUP_DIR);
    return result;
});

ipcMain.handle('get-backup-list', async () => {
    if (!fs.existsSync(BACKUP_DIR)) return [];
    return fs.readdirSync(BACKUP_DIR)
        .filter(f => f.startsWith('backup_') && f.endsWith('.db'))
        .map(f => {
            const stats = fs.statSync(path.join(BACKUP_DIR, f));
            return { filename: f, created: stats.mtime.toISOString(), sizeBytes: stats.size };
        })
        .sort((a, b) => b.created.localeCompare(a.created));
});