// Accounts and sessions. Passwords are stored as salted scrypt hashes,
// and session tokens are stored hashed, so neither can be read from the database.
const crypto = require('crypto');
const { promisify } = require('util');
const scrypt = promisify(crypto.scrypt);
const { InputError } = require('./schema');

const COOKIE = 'ryde_session';
const DAYS = 30;
const sha = v => crypto.createHash('sha256').update(v).digest('hex');

async function hashPassword(password) {
    const salt = crypto.randomBytes(16);
    return salt.toString('hex') + ':' + (await scrypt(password, salt, 64)).toString('hex');
}
async function checkPassword(password, stored) {
    const [salt, hash] = stored.split(':');
    return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), await scrypt(password, Buffer.from(salt, 'hex'), 64));
}
const nobody = hashPassword(crypto.randomBytes(16).toString('hex'));

module.exports = function auth(app, db) {
    const ip = req => (process.env.VERCEL && req.headers['x-real-ip']) || req.socket.remoteAddress || '';
    const cookie = (req, res, value, age) => res.append('Set-Cookie',
        `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${process.env.VERCEL ? '; Secure' : ''}`);
    const token = req => new RegExp(`(?:^|;\\s*)${COOKIE}=([\\w-]+)`).exec(req.headers.cookie || '')?.[1];
    const publicView = a => ({ name: a.name, email: a.email });

    async function startSession(req, res, accountID) {
        const value = crypto.randomBytes(32).toString('base64url');
        await db.query('DELETE FROM login_session WHERE expires_at < ?', [Date.now()]);
        await db.query('INSERT INTO login_session (token_hash, accountID, expires_at) VALUES (?, ?, ?)', [sha(value), accountID, Date.now() + DAYS * 864e5]);
        cookie(req, res, value, DAYS * 86400);
    }
    // Counts tries and answers false once there are too many
    async function allowed(key, max, minutes) {
        const id = sha(key), now = Date.now();
        await db.query('DELETE FROM login_attempt WHERE resets_at < ?', [now]);
        await db.query('INSERT INTO login_attempt (attempt_key, tries, resets_at) VALUES (?, 1, ?) ON DUPLICATE KEY UPDATE tries = tries + 1', [id, now + minutes * 6e4]);
        const [[row]] = await db.query('SELECT tries FROM login_attempt WHERE attempt_key = ?', [id]);
        return !row || row.tries <= max;
    }
    const tooMany = res => res.status(429).json({ error: 'Too many tries. Wait 15 minutes and try again.' });

    function readName(v) {
        const name = typeof v === 'string' ? v.trim() : '';
        if (!name || name.length > 100) throw new InputError('Enter your name');
        return name;
    }
    function readPassword(v) {
        if (typeof v !== 'string' || v.length < 8) throw new InputError('Use at least 8 characters for the password');
        if (v.length > 200) throw new InputError('That password is too long');
        return v;
    }
    async function current(req) {
        const value = token(req);
        if (!value) return null;
        const [[row]] = await db.query('SELECT a.* FROM login_session s JOIN account a ON a.accountID = s.accountID WHERE s.token_hash = ? AND s.expires_at > ?', [sha(value), Date.now()]);
        return row || null;
    }
    async function requireAccount(req, res, next) {
        req.account = await current(req);
        if (!req.account) return res.status(401).json({ error: 'Log in to continue' });
        next();
    }

    app.get('/api/session', async (req, res) => {
        const account = await current(req);
        res.json({ account: account && publicView(account) });
    });

    app.post('/api/signup', async (req, res) => {
        const name = readName(req.body?.name);
        const email = String(req.body?.email || '').trim().toLowerCase();
        if (email.length > 190 || !/^\S+@\S+\.\S+$/.test(email)) throw new InputError('Enter a valid email address');
        const password = readPassword(req.body?.password);
        if (!await allowed('signup ' + ip(req), 10, 15)) return tooMany(res);
        let made;
        try { [made] = await db.query('INSERT INTO account (name, email, password_hash) VALUES (?, ?, ?)', [name, email, await hashPassword(password)]); }
        catch (err) {
            if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'There is already an account with this email. Log in instead.' });
            throw err;
        }
        await startSession(req, res, made.insertId);
        res.status(201).json({ account: { name, email } });
    });

    app.post('/api/login', async (req, res) => {
        const email = String(req.body?.email || '').trim().toLowerCase();
        const password = typeof req.body?.password === 'string' ? req.body.password.slice(0, 200) : '';
        if (!await allowed(`login ${ip(req)} ${email}`, 10, 15) || !await allowed('login ' + ip(req), 50, 15)) return tooMany(res);
        const [[account]] = await db.query('SELECT * FROM account WHERE email = ?', [email]);
        const right = await checkPassword(password, account ? account.password_hash : await nobody);
        if (!account || !right) return res.status(401).json({ error: 'The email or password is wrong.' });
        await db.query('DELETE FROM login_attempt WHERE attempt_key = ?', [sha(`login ${ip(req)} ${email}`)]);
        await startSession(req, res, account.accountID);
        res.json({ account: publicView(account) });
    });

    app.post('/api/logout', async (req, res) => {
        if (token(req)) await db.query('DELETE FROM login_session WHERE token_hash = ?', [sha(token(req))]);
        cookie(req, res, '', 0);
        res.json({ ok: true });
    });

    app.put('/api/account', requireAccount, async (req, res) => {
        const name = readName(req.body?.name);
        await db.query('UPDATE account SET name = ? WHERE accountID = ?', [name, req.account.accountID]);
        res.json({ account: { name, email: req.account.email } });
    });

    const confirmed = async (req, res) => {
        if (!await allowed('confirm ' + req.account.accountID, 10, 15)) { tooMany(res); return false; }
        const given = typeof req.body?.password === 'string' ? req.body.password.slice(0, 200) : '';
        if (await checkPassword(given, req.account.password_hash)) return true;
        res.status(403).json({ error: 'The current password is wrong.' });
        return false;
    };
    app.put('/api/account/password', requireAccount, async (req, res) => {
        const next = readPassword(req.body?.newPassword);
        if (!await confirmed(req, res)) return;
        await db.query('UPDATE account SET password_hash = ? WHERE accountID = ?', [await hashPassword(next), req.account.accountID]);
        await db.query('DELETE FROM login_session WHERE accountID = ?', [req.account.accountID]); // log out everywhere else
        await startSession(req, res, req.account.accountID);
        res.json({ ok: true });
    });
    app.delete('/api/account', requireAccount, async (req, res) => {
        if (!await confirmed(req, res)) return;
        await db.query('DELETE FROM account WHERE accountID = ?', [req.account.accountID]);
        cookie(req, res, '', 0);
        res.json({ ok: true });
    });

    return requireAccount;
};
