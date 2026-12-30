const express = require('express');
const mysql = require('mysql2/promise');
const path = require('path');
const { TABLES, createStatements, clean, InputError } = require('./schema');
const sampleData = require('./public/sample-data.js');

const app = express();
const port = process.env.PORT || 3000;
const env = process.env;
const configured = Boolean(env.DB_HOST || env.TIDB_HOST);

// Uses environment variables online, and local MySQL defaults on your computer
const db = mysql.createPool({
    host: env.DB_HOST || env.TIDB_HOST || '127.0.0.1',
    port: Number(env.DB_PORT || env.TIDB_PORT) || 3306,
    user: env.DB_USER || env.TIDB_USER || 'root',
    password: env.DB_PASSWORD || env.TIDB_PASSWORD || '',
    database: env.DB_NAME || env.TIDB_DATABASE || 'rydedb',
    ssl: env.DB_SSL === 'true' || env.TIDB_HOST ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
    dateStrings: true, // keep dates exactly as stored, whatever the server time zone
    waitForConnections: true,
    connectionLimit: 5
});

app.disable('x-powered-by');
app.use(express.static(path.join(__dirname, 'public')));
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

// Create the tables once, before the first request that needs them
let tablesReady;
async function createTables() {
    for (const sql of createStatements()) await db.query(sql);
}
app.use('/api', async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    tablesReady ||= createTables();
    try { await tablesReady; }
    catch (err) {
        tablesReady = undefined; // try again on the next request
        console.error('Database not ready:', err.message);
        return res.status(503).json({ error: 'The database did not answer. Try again in a minute.', configured });
    }
    // Only this site may change data
    if (req.method !== 'GET' && req.headers.origin) {
        let from; try { from = new URL(req.headers.origin).host; } catch { from = ''; }
        if (from !== req.headers.host) return res.status(403).json({ error: 'This request came from another site.' });
    }
    next();
});
app.use('/api', express.json({ limit: '50kb' }));

const requireAccount = require('./auth')(app, db);

/* Records. Every query is limited to the account that is logged in. */
const LIMIT = 2000;
const tableOf = req => {
    if (!Object.hasOwn(TABLES, req.params.table)) throw new InputError('There is no such section');
    return req.params.table;
};
const insert = (cx, table, row) => cx.query('INSERT INTO ?? (??) VALUES (?)', [table, Object.keys(row), Object.values(row)]);

// Runs work one at a time per account, so two saves never get the same number
async function inTurn(accountID, work) {
    const cx = await db.getConnection();
    try {
        await cx.beginTransaction();
        await cx.query('SELECT accountID FROM account WHERE accountID = ? FOR UPDATE', [accountID]);
        const result = await work(cx);
        await cx.commit();
        return result;
    } catch (err) { await cx.rollback(); throw err; }
    finally { cx.release(); }
}

app.get('/api/data', requireAccount, async (req, res) => {
    const names = Object.keys(TABLES);
    const lists = await Promise.all(names.map(async t => {
        const [rows] = await db.query('SELECT ?? FROM ?? WHERE accountID = ? ORDER BY ??', [[TABLES[t].id, ...Object.keys(TABLES[t].cols)], t, req.account.accountID, TABLES[t].id]);
        return [t, rows];
    }));
    res.json(Object.fromEntries(lists));
});

app.post('/api/records/:table', requireAccount, async (req, res) => {
    const table = tableOf(req), { id } = TABLES[table], row = clean(table, req.body), { accountID } = req.account;
    const made = await inTurn(accountID, async cx => {
        const [[{ last, total }]] = await cx.query('SELECT COALESCE(MAX(??), 0) AS last, COUNT(*) AS total FROM ?? WHERE accountID = ?', [id, table, accountID]);
        if (total >= LIMIT) throw new InputError(`This section is full. It holds up to ${LIMIT} records`);
        await insert(cx, table, { accountID, [id]: last + 1, ...row });
        return last + 1;
    });
    res.status(201).json({ id: made });
});

app.put('/api/records/:table/:id', requireAccount, async (req, res) => {
    const table = tableOf(req), { id } = TABLES[table];
    const [done] = await db.query('UPDATE ?? SET ? WHERE accountID = ? AND ?? = ?', [table, clean(table, req.body), req.account.accountID, id, Number(req.params.id) || 0]);
    if (!done.affectedRows) return res.status(404).json({ error: 'This record no longer exists.' });
    res.json({ ok: true });
});

app.delete('/api/records/:table/:id', requireAccount, async (req, res) => {
    const table = tableOf(req);
    const [done] = await db.query('DELETE FROM ?? WHERE accountID = ? AND ?? = ?', [table, req.account.accountID, TABLES[table].id, Number(req.params.id) || 0]);
    if (!done.affectedRows) return res.status(404).json({ error: 'This record no longer exists.' });
    res.json({ ok: true });
});

// Fills an empty account with the made-up records
app.post('/api/sample', requireAccount, async (req, res) => {
    const { accountID } = req.account;
    await inTurn(accountID, async cx => {
        for (const t of Object.keys(TABLES)) {
            const [[{ total }]] = await cx.query('SELECT COUNT(*) AS total FROM ?? WHERE accountID = ?', [t, accountID]);
            if (total) throw new InputError('Sample records can only be added to an empty account');
        }
        for (const t of Object.keys(TABLES)) for (const row of sampleData[t]) await insert(cx, t, { accountID, ...row });
    });
    res.status(201).json({ ok: true });
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

app.use((err, req, res, next) => {
    if (err instanceof InputError) return res.status(400).json({ error: err.message + '.' });
    if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') return res.status(400).json({ error: 'The request could not be read.' });
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Another record already uses this email or code. Change it and save again.' });
    if (err.code === 'ER_NO_REFERENCED_ROW_2') return res.status(400).json({ error: 'A linked record no longer exists. Reload the page and choose again.' });
    console.error(err);
    res.status(500).json({ error: 'Something went wrong on the server. Try again.' });
});

app.listen(port, () => console.log(`RydeDB is running at http://localhost:${port}`));
