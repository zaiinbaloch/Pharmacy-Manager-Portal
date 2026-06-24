// db/idGenerator.js
// Sequential ID generators matching the formats locked in the handoff doc:
//   MED-0001, VEN-0001, CUST-0001, STF-0001  (simple auto-increment, 4 digits)
//   BILL-YYYYMMDD-0001 / WBILL-YYYYMMDD-0001 (date + daily counter)
//   TRD-YYYYMMDD-0001                        (date + daily counter)
//
// All functions are promise-based wrappers around the sqlite3 callback API
// so callers can await them inside async IPC handlers.

function generateSimpleId(db, table, idColumn, prefix) {
    return new Promise((resolve, reject) => {
        const query = `SELECT ${idColumn} FROM ${table} WHERE ${idColumn} LIKE ? ORDER BY ${idColumn} DESC LIMIT 1`;
        db.get(query, [`${prefix}-%`], (err, row) => {
            if (err) return reject(err);
            if (!row) return resolve(`${prefix}-0001`);
            const lastNum = parseInt(row[idColumn].split('-').pop(), 10);
            resolve(`${prefix}-${String(lastNum + 1).padStart(4, '0')}`);
        });
    });
}

function generateDateBasedId(db, table, idColumn, prefix) {
    return new Promise((resolve, reject) => {
        const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        const fullPrefix = `${prefix}-${dateStr}`;
        const query = `SELECT ${idColumn} FROM ${table} WHERE ${idColumn} LIKE ? ORDER BY ${idColumn} DESC LIMIT 1`;
        db.get(query, [`${fullPrefix}-%`], (err, row) => {
            if (err) return reject(err);
            if (!row) return resolve(`${fullPrefix}-0001`);
            const lastNum = parseInt(row[idColumn].split('-').pop(), 10);
            resolve(`${fullPrefix}-${String(lastNum + 1).padStart(4, '0')}`);
        });
    });
}

function generateBillId(db, billType) {
    const prefix = billType === 'wholesale' ? 'WBILL' : 'BILL';
    return generateDateBasedId(db, 'sales_invoices', 'invoice_id', prefix);
}

function generateTradeoffId(db) {
    return generateDateBasedId(db, 'tradeoffs', 'tradeoff_id', 'TRD');
}

module.exports = { generateSimpleId, generateDateBasedId, generateBillId, generateTradeoffId };
