// db/backup.js
// Monthly SQLite snapshot backups, with automatic pruning of any backup
// file older than 2 years (730 days). No native scheduling package is used
// (avoids another node-gyp dependency) - instead we check once on startup
// and then once every 24h via setInterval, which is precise enough for a
// "once a month" cadence.

const fs = require('fs');
const path = require('path');
const { DB_FILE_PREFIX } = require('../branding');

const TWO_YEARS_MS = 2 * 365 * 24 * 60 * 60 * 1000;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function ensureDir(dir) {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function monthKey(date = new Date()) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * Creates a snapshot copy of the live DB file if one hasn't already been
 * made for the current calendar month. Safe to call as often as you like -
 * it no-ops if this month's backup already exists.
 */
function runMonthlyBackupIfNeeded(dbPath, backupDir) {
    ensureDir(backupDir);

    if (!fs.existsSync(dbPath)) {
        console.error(`[BACKUP] Source database not found at ${dbPath}, skipping.`);
        return { ran: false, reason: 'source-missing' };
    }

    const key = monthKey();
    const backupFilename = `backup_${DB_FILE_PREFIX}_${key}.db`;
    const backupPath = path.join(backupDir, backupFilename);

    if (fs.existsSync(backupPath)) {
        return { ran: false, reason: 'already-exists', path: backupPath };
    }

    try {
        fs.copyFileSync(dbPath, backupPath);
        console.log(`[BACKUP] Created monthly snapshot: ${backupPath}`);
        pruneOldBackups(backupDir);
        return { ran: true, path: backupPath };
    } catch (err) {
        console.error('[BACKUP] Failed to create snapshot:', err.message);
        return { ran: false, reason: 'copy-failed', error: err.message };
    }
}

/**
 * Deletes any backup_*.db file in backupDir whose last-modified time is
 * older than 2 years. Runs automatically after every successful backup,
 * and can also be called standalone (e.g. on every app startup) so old
 * files get cleaned up even in months where no fresh backup happens to run.
 */
function pruneOldBackups(backupDir) {
    if (!fs.existsSync(backupDir)) return { prunedCount: 0 };

    const cutoff = Date.now() - TWO_YEARS_MS;
    let prunedCount = 0;

    for (const file of fs.readdirSync(backupDir)) {
        if (!file.startsWith('backup_') || !file.endsWith('.db')) continue;
        const filePath = path.join(backupDir, file);
        try {
            const stats = fs.statSync(filePath);
            if (stats.mtimeMs < cutoff) {
                fs.unlinkSync(filePath);
                prunedCount++;
                console.log(`[BACKUP] Pruned backup older than 2 years: ${file}`);
            }
        } catch (err) {
            console.error(`[BACKUP] Failed to inspect/delete ${file}:`, err.message);
        }
    }
    return { prunedCount };
}

/**
 * Starts the backup lifecycle: runs an immediate check on app launch (in
 * case the app wasn't open on the 1st of the month), then re-checks once
 * every 24 hours for as long as the app stays open.
 */
function startBackupScheduler(dbPath, backupDir) {
    runMonthlyBackupIfNeeded(dbPath, backupDir);
    pruneOldBackups(backupDir);

    const intervalHandle = setInterval(() => {
        runMonthlyBackupIfNeeded(dbPath, backupDir);
    }, ONE_DAY_MS);

    console.log('[BACKUP] Scheduler started - checking daily, backing up monthly, pruning >2yr old files.');
    return intervalHandle;
}

module.exports = { runMonthlyBackupIfNeeded, pruneOldBackups, startBackupScheduler, monthKey };
