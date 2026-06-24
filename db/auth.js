// db/auth.js
// Password hashing helpers. Uses bcryptjs (pure JS, no native compile step)
// so it never blocks the .exe build pipeline the way native modules can.

const bcrypt = require('bcryptjs');

const SALT_ROUNDS = 10;

function hashPassword(plainPassword) {
    return bcrypt.hashSync(plainPassword, SALT_ROUNDS);
}

function verifyPassword(plainPassword, storedHash) {
    // Defensive: if a legacy plaintext password ever slipped into the DB
    // (e.g. from the very first version of this app), bcrypt hashes always
    // start with $2a$/$2b$/$2y$. Anything else can't be a valid bcrypt hash,
    // so we fail closed instead of throwing.
    if (typeof storedHash !== 'string' || !storedHash.startsWith('$2')) {
        return false;
    }
    return bcrypt.compareSync(plainPassword, storedHash);
}

module.exports = { hashPassword, verifyPassword };
