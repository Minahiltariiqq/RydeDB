// One description of every table. It creates the tables and checks what people save.
// Column types: text, phone, email, int, number, flag, date, datetime, ref
const TABLES = {
    user: { id: 'userID', cols: { name: ['text', 100], phoneNo: ['phone'], Email: ['email'] }, unique: 'Email' },
    driver: { id: 'driverID', cols: { license: ['text', 100], insurance_doc: ['text', 255], availability: ['flag'], driver_rating: ['number', 0, 5], Current_Location: ['text', 255], userID: ['ref', 'user'] } },
    passenger: { id: 'passengerID', cols: { location: ['text', 255], passenger_rating: ['number', 0, 5], payment_preference: ['text', 50], userID: ['ref', 'user'] } },
    vehicle: { id: 'vehicleID', cols: { model: ['text', 100], capacity: ['int', 1, 100], availability: ['flag'], vehicle_type: ['text', 50], Child_seat: ['flag'], driverID: ['ref', 'driver'] } },
    promotion: { id: 'promotionID', cols: { promo_code: ['text', 50], discount_percent: ['number', 0, 100], valid_from: ['date'], valid_to: ['date'], description: ['text', 2000], status: ['text', 50] }, unique: 'promo_code' },
    ride: { id: 'rideID', cols: { pickup_location: ['text', 255], dropoff_location: ['text', 255], proximity: ['number', 0, 99999], status: ['text', 50], availability: ['flag'], booking_date: ['date'], price: ['number', 0, 99999999], preference: ['text', 100], driverID: ['ref', 'driver'], passengerID: ['ref', 'passenger'], vehicleID: ['ref', 'vehicle'], promotionID: ['ref', 'promotion'] } },
    ride_history: { id: 'RideHistoryID', cols: { passengerID: ['ref', 'passenger'], driverID: ['ref', 'driver'], rideID: ['ref', 'ride'], journey: ['text', 2000] } },
    vehicle_maintenance: { id: 'vehicle_maintenanceID', cols: { vehicleID: ['ref', 'vehicle'], date_of_maintainence: ['date'], description: ['text', 2000], records: ['text', 2000], cost: ['number', 0, 99999999] } },
    payment: { id: 'paymentID', cols: { rideID: ['ref', 'ride'], amount: ['number', 0, 99999999], payment_method: ['text', 50], payment_status: ['text', 50], payed_at: ['datetime'] } },
    support_request: { id: 'reqID', cols: { passengerID: ['ref', 'passenger'], rideID: ['ref', 'ride'], driverID: ['ref', 'driver'], status: ['text', 50], description: ['text', 2000], submitted_at: ['date'] } },
    feedback: { id: 'feedbackID', cols: { rideID: ['ref', 'ride'], passengerID: ['ref', 'passenger'], driverID: ['ref', 'driver'], rating: ['int', 1, 5], review: ['text', 2000], insights: ['text', 2000] } }
};

const SQL_TYPES = {
    text: n => (n > 255 ? 'TEXT' : `VARCHAR(${n})`), phone: () => 'VARCHAR(20)', email: () => 'VARCHAR(100)',
    int: () => 'INT', number: () => 'DECIMAL(10,2)', flag: () => 'BOOLEAN', date: () => 'DATE', datetime: () => 'DATETIME', ref: () => 'INT'
};

// Every record belongs to an account, and can only point at records in the same account
function createStatements() {
    const list = [
        `CREATE TABLE IF NOT EXISTS account (
            accountID INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(100) NOT NULL,
            email VARCHAR(190) NOT NULL UNIQUE,
            password_hash VARCHAR(255) NOT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        )`,
        `CREATE TABLE IF NOT EXISTS login_session (
            token_hash CHAR(64) NOT NULL PRIMARY KEY,
            accountID INT NOT NULL,
            expires_at BIGINT NOT NULL,
            FOREIGN KEY (accountID) REFERENCES account (accountID) ON DELETE CASCADE
        )`,
        `CREATE TABLE IF NOT EXISTS login_attempt (
            attempt_key CHAR(64) NOT NULL PRIMARY KEY,
            tries INT NOT NULL,
            resets_at BIGINT NOT NULL
        )`
    ];
    for (const [table, t] of Object.entries(TABLES)) {
        const lines = ['accountID INT NOT NULL', `${t.id} INT NOT NULL`];
        const keys = [`PRIMARY KEY (accountID, ${t.id})`, 'FOREIGN KEY (accountID) REFERENCES account (accountID) ON DELETE CASCADE'];
        for (const [col, [type, arg]] of Object.entries(t.cols)) {
            lines.push(`${col} ${SQL_TYPES[type](arg)} NOT NULL`);
            if (type === 'ref') keys.push(`FOREIGN KEY (accountID, ${col}) REFERENCES \`${arg}\` (accountID, ${TABLES[arg].id}) ON DELETE CASCADE`);
        }
        if (t.unique) keys.push(`UNIQUE KEY one_${t.unique} (accountID, ${t.unique})`);
        list.push(`CREATE TABLE IF NOT EXISTS \`${table}\` (${[...lines, ...keys].join(', ')})`);
    }
    return list;
}

class InputError extends Error {}

const realDate = v => { const d = new Date(v + 'T00:00:00Z'); return !isNaN(d) && d.toISOString().slice(0, 10) === v; };

function clean(table, body) {
    const row = {};
    for (const [col, [type, a, b]] of Object.entries(TABLES[table].cols)) {
        const raw = body?.[col];
        const bad = why => { throw new InputError(`${col.replace(/_/g, ' ')} ${why}`); };
        if (raw === undefined || raw === null || raw === '' || typeof raw === 'object') bad('is missing');
        const v = String(raw).trim();
        if (type === 'text') { if (!v) bad('is missing'); if (v.length > a) bad(`is longer than ${a} characters`); row[col] = v; }
        else if (type === 'phone') { if (!/^\d{10,15}$/.test(v)) bad('needs 10 to 15 digits'); row[col] = v; }
        else if (type === 'email') { if (v.length > 100 || !/^\S+@\S+\.\S+$/.test(v)) bad('is not a valid email address'); row[col] = v; }
        else if (type === 'flag') { if (!/^(0|1|true|false)$/.test(v)) bad('must be yes or no'); row[col] = v === '1' || v === 'true' ? 1 : 0; }
        else if (type === 'date') { if (!/^\d{4}-\d\d-\d\d$/.test(v) || !realDate(v)) bad('is not a valid date'); row[col] = v; }
        else if (type === 'datetime') { if (!/^\d{4}-\d\d-\d\d ([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(v) || !realDate(v.slice(0, 10))) bad('is not a valid date and time'); row[col] = v; }
        else {
            const n = Number(v);
            if (!v || !Number.isFinite(n) || (type !== 'number' && !Number.isInteger(n))) bad('is not a valid number');
            if (type !== 'ref' && (n < a || n > b)) bad(`must be between ${a} and ${b}`);
            row[col] = n;
        }
    }
    if (table === 'promotion' && row.valid_to < row.valid_from) throw new InputError('The end date is before the start date');
    return row;
}

module.exports = { TABLES, createStatements, clean, InputError };
