// server.js
const express = require('express');
const mysql = require('mysql2');
const bodyParser = require('body-parser');
const path = require('path');
const cors = require('cors'); // NEW: Import cors

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public'))); // Assuming your HTML files are in a 'public' directory
app.use(cors()); // NEW: Enable CORS for all requests

// MySQL Connection
// Uses environment variables online, and local MySQL defaults on your computer
const db = mysql.createPool({
    host: process.env.DB_HOST || process.env.TIDB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || process.env.TIDB_PORT) || 3306,
    user: process.env.DB_USER || process.env.TIDB_USER || 'root',
    password: process.env.DB_PASSWORD || process.env.TIDB_PASSWORD || '',
    database: process.env.DB_NAME || process.env.TIDB_DATABASE || 'coursedb',
    ssl: (process.env.DB_SSL === 'true' || process.env.TIDB_HOST) ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
    dateStrings: true, // keep dates exactly as stored, whatever the server time zone
    waitForConnections: true,
    connectionLimit: 5
});

// Make sure the tables exist before any request touches the database
let tablesReady;
app.use((req, res, next) => {
    if (!tablesReady) {
        tablesReady = createTables().catch(err => {
            tablesReady = undefined; // try again on the next request
            throw err;
        });
    }
    tablesReady.then(() => next()).catch(err => {
        console.error('Database not ready:', err.message);
        res.status(503).json({
            error: 'Database not available',
            configured: Boolean(process.env.DB_HOST || process.env.TIDB_HOST)
        });
    });
});

// Serve the dashboard (if index.html is your main entry point)
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Everything the interface needs, in one request
const TABLES = ['user', 'driver', 'passenger', 'vehicle', 'promotion', 'ride', 'ride_history', 'vehicle_maintenance', 'payment', 'support_request', 'feedback'];
app.get('/api/data', async (req, res) => {
    try {
        const lists = await Promise.all(TABLES.map(t => db.promise().query('SELECT * FROM ?? ORDER BY 1', [t])));
        res.set('Cache-Control', 'no-store').json(Object.fromEntries(TABLES.map((t, i) => [t, lists[i][0]])));
    } catch (err) {
        console.error('Could not load data:', err.message);
        res.status(500).json({ error: 'Could not load data' });
    }
});

// Reusable response handler for consistency
function handleResponse(res) {
    return (err, result) => {
        if (err) {
            console.error('Database error:', err);
            // Check for duplicate entry errors (MySQL error code for duplicate primary key/unique constraint)
            if (err.code === 'ER_DUP_ENTRY') {
                return res.status(409).send('Duplicate entry: An item with this ID or unique code already exists.');
            }
            return res.status(500).send('Error processing the request: ' + err.message); // Send error message to frontend
        }
        // For delete operations, check affectedRows to determine if a record was found
        if (result && result.affectedRows === 0 && res.req.method === 'POST' && res.req.path.includes('delete')) {
            return res.status(404).send('Record not found for deletion.');
        }
        res.status(200).json({ success: true, message: 'Operation successful', result }); // Send success message
    };
}


const createTables = async () => {
    const tables = [
        `CREATE TABLE IF NOT EXISTS user (
            userID INT PRIMARY KEY NOT NULL,
            name VARCHAR(100) NOT NULL,
            phoneNo VARCHAR(20) NOT NULL,
            Email VARCHAR(100) NOT NULL UNIQUE
        );`, // Added UNIQUE to Email

        `CREATE TABLE IF NOT EXISTS driver (
            driverID INT PRIMARY KEY NOT NULL,
            license VARCHAR(100) NOT NULL,
            insurance_doc VARCHAR(255) NOT NULL,
            availability BOOLEAN NOT NULL,
            driver_rating DECIMAL(3,2) NOT NULL,
            Current_Location VARCHAR(255) NOT NULL,
            userID INT NOT NULL,
            FOREIGN KEY (userID) REFERENCES user(userID) ON DELETE CASCADE ON UPDATE CASCADE
        );`,

        `CREATE TABLE IF NOT EXISTS passenger (
            passengerID INT PRIMARY KEY NOT NULL,
            location VARCHAR(255) NOT NULL,
            passenger_rating DECIMAL(3,2) NOT NULL,
            payment_preference VARCHAR(50) NOT NULL,
            userID INT NOT NULL,
            FOREIGN KEY (userID) REFERENCES user(userID) ON DELETE CASCADE ON UPDATE CASCADE
        );`,

        `CREATE TABLE IF NOT EXISTS vehicle (
            vehicleID INT PRIMARY KEY NOT NULL,
            model VARCHAR(100) NOT NULL,
            capacity INT NOT NULL,
            availability BOOLEAN NOT NULL,
            vehicle_type VARCHAR(50) NOT NULL,
            Child_seat BOOLEAN NOT NULL,
            driverID INT NOT NULL,
            FOREIGN KEY (driverID) REFERENCES driver(driverID) ON DELETE CASCADE ON UPDATE CASCADE
        );`,

        `CREATE TABLE IF NOT EXISTS promotion (
            promotionID INT PRIMARY KEY NOT NULL,
            promo_code VARCHAR(50) NOT NULL UNIQUE, -- Added UNIQUE
            discount_percent DECIMAL(5,2) NOT NULL,
            valid_from DATE NOT NULL,
            valid_to DATE NOT NULL,
            description TEXT NOT NULL,
            status VARCHAR(50) NOT NULL
        );`,

        `CREATE TABLE IF NOT EXISTS ride (
            rideID INT PRIMARY KEY NOT NULL,
            pickup_location VARCHAR(255) NOT NULL,
            dropoff_location VARCHAR(255) NOT NULL,
            proximity FLOAT NOT NULL,
            status VARCHAR(50) NOT NULL,
            availability BOOLEAN NOT NULL,
            booking_date DATE NOT NULL,
            price DECIMAL(10,2) NOT NULL,
            preference VARCHAR(100) NOT NULL,
            driverID INT NOT NULL,
            passengerID INT NOT NULL,
            vehicleID INT NOT NULL,
            promotionID INT NOT NULL,
            FOREIGN KEY (driverID) REFERENCES driver(driverID) ON DELETE CASCADE ON UPDATE CASCADE,
            FOREIGN KEY (passengerID) REFERENCES passenger(passengerID) ON DELETE CASCADE ON UPDATE CASCADE,
            FOREIGN KEY (vehicleID) REFERENCES vehicle(vehicleID) ON DELETE CASCADE ON UPDATE CASCADE,
            FOREIGN KEY (promotionID) REFERENCES promotion(promotionID) ON DELETE CASCADE ON UPDATE CASCADE
        );`,

        `CREATE TABLE IF NOT EXISTS ride_history (
            RideHistoryID INT PRIMARY KEY NOT NULL,
            passengerID INT NOT NULL,
            driverID INT NOT NULL,
            rideID INT NOT NULL,
            journey TEXT NOT NULL,
            FOREIGN KEY (passengerID) REFERENCES passenger(passengerID) ON DELETE CASCADE ON UPDATE CASCADE,
            FOREIGN KEY (driverID) REFERENCES driver(driverID) ON DELETE CASCADE ON UPDATE CASCADE,
            FOREIGN KEY (rideID) REFERENCES ride(rideID) ON DELETE CASCADE ON UPDATE CASCADE
        );`,

        `CREATE TABLE IF NOT EXISTS vehicle_maintenance (
            vehicle_maintenanceID INT PRIMARY KEY NOT NULL,
            vehicleID INT NOT NULL,
            date_of_maintainence DATE NOT NULL,
            description TEXT NOT NULL,
            records TEXT NOT NULL,
            cost DECIMAL(10,2) NOT NULL,
            FOREIGN KEY (vehicleID) REFERENCES vehicle(vehicleID) ON DELETE CASCADE ON UPDATE CASCADE
        );`,

        `CREATE TABLE IF NOT EXISTS payment (
            paymentID INT PRIMARY KEY NOT NULL,
            rideID INT NOT NULL,
            amount DECIMAL(10,2) NOT NULL,
            payment_method VARCHAR(50) NOT NULL,
            payment_status VARCHAR(50) NOT NULL,
            payed_at DATETIME NOT NULL,
            FOREIGN KEY (rideID) REFERENCES ride(rideID) ON DELETE CASCADE ON UPDATE CASCADE
        );`,

        `CREATE TABLE IF NOT EXISTS support_request (
            reqID INT PRIMARY KEY NOT NULL,
            passengerID INT NOT NULL,
            rideID INT NOT NULL,
            driverID INT NOT NULL,
            status VARCHAR(50) NOT NULL,
            description TEXT NOT NULL,
            submitted_at DATE NOT NULL,
            FOREIGN KEY (passengerID) REFERENCES passenger(passengerID) ON DELETE CASCADE ON UPDATE CASCADE,
            FOREIGN KEY (rideID) REFERENCES ride(rideID) ON DELETE CASCADE ON UPDATE CASCADE,
            FOREIGN KEY (driverID) REFERENCES driver(driverID) ON DELETE CASCADE ON UPDATE CASCADE
        );`,

        `CREATE TABLE IF NOT EXISTS feedback (
            feedbackID INT PRIMARY KEY NOT NULL,
            rideID INT NOT NULL,
            passengerID INT NOT NULL,
            driverID INT NOT NULL,
            rating INT NOT NULL,
            review TEXT NOT NULL,
            insights TEXT NOT NULL,
            FOREIGN KEY (rideID) REFERENCES ride(rideID) ON DELETE CASCADE ON UPDATE CASCADE,
            FOREIGN KEY (passengerID) REFERENCES passenger(passengerID) ON DELETE CASCADE ON UPDATE CASCADE,
            FOREIGN KEY (driverID) REFERENCES driver(driverID) ON DELETE CASCADE ON UPDATE CASCADE
        );`
    ];

    for (const sql of tables) {
        await new Promise((resolve, reject) => {
            db.query(sql, (err, result) => {
                if (err) {
                    console.error('Error creating table:', err);
                    reject(err);
                } else {
                    console.log('Table created or already exists');
                    resolve(result);
                }
            });
        });
    }
    console.log('All tables created successfully');
};

/* ====================
    1. User
==================== */
// Add User
app.post('/add_user', (req, res) => {
    const { userID, name, phoneNo, Email } = req.body;
    if (!userID || !name || !phoneNo || !Email) {
        return res.status(400).send('Missing required fields');
    }
    const sql = 'INSERT INTO user (userID, name, phoneNo, Email) VALUES (?, ?, ?, ?)';
    db.query(sql, [userID, name, phoneNo, Email], handleResponse(res));
});
// Get all User IDs
app.get('/get_user_ids', (req, res) => {
    db.query('SELECT userID FROM user', (err, results) => {
        if (err) return res.status(500).json({ error: 'DB error' });
        res.json(results);
    });
});

// Get one user
app.get('/user/:id', (req, res) => {
    db.query('SELECT * FROM user WHERE userID = ?', [req.params.id], (err, results) => {
        if (err) return res.status(500).json({ error: 'DB error' });
        res.json(results[0]);
    });
});

// Update user
app.post('/update_user', (req, res) => {
    const { userID, name, phoneNo, Email } = req.body;
    const sql = 'UPDATE user SET name = ?, phoneNo = ?, Email = ? WHERE userID = ?';
    db.query(sql, [name, phoneNo, Email, userID], handleResponse(res));
});

// Delete user
app.post('/delete_user', (req, res) => {
    db.query('DELETE FROM user WHERE userID = ?', [req.body.userID], handleResponse(res));
});


/* ====================
    2. Driver
==================== */
// Add Driver
app.post('/submit_driver', (req, res) => {
    const { driverID, license, insurance_doc, availability, driver_rating, Current_Location, userID } = req.body;
    const sql = 'INSERT INTO driver (driverID, license, insurance_doc, availability, driver_rating, Current_Location, userID) VALUES (?, ?, ?, ?, ?, ?, ?)';
    db.query(sql, [driverID, license, insurance_doc, availability, driver_rating, Current_Location, userID], handleResponse(res));
});
// Get all Driver IDs for dropdown
app.get('/get_driver_ids', (req, res) => {
    db.query('SELECT driverID FROM driver', (err, results) => {
        if (err) return res.status(500).json({ error: 'DB error' });
        res.json(results);
    });
});

// Get one driver by ID
app.get('/driver/:id', (req, res) => {
    const id = req.params.id;
    db.query('SELECT * FROM driver WHERE driverID = ?', [id], (err, results) => {
        if (err) return res.status(500).json({ error: 'DB error' });
        if (results.length === 0) return res.status(404).json({ error: 'Not found' });
        res.json(results[0]);
    });
});

// Update driver
app.post('/update_driver', (req, res) => {
    const { driverID, license, insurance_doc, availability, driver_rating, Current_Location, userID } = req.body;
    const sql = `
        UPDATE driver SET
            license = ?,
            insurance_doc = ?,
            availability = ?,
            driver_rating = ?,
            Current_Location = ?,
            userID = ?
        WHERE driverID = ?
    `;
    db.query(sql, [license, insurance_doc, availability, driver_rating, Current_Location, userID, driverID], handleResponse(res));
});

// Delete driver
app.post('/delete_driver', (req, res) => {
    const { driverID } = req.body;
    const sql = 'DELETE FROM driver WHERE driverID = ?';
    db.query(sql, [driverID], handleResponse(res));
});


/* ====================
    3. Passenger
==================== */
// Add Passenger
app.post('/submit_passenger', (req, res) => {
    const { passengerID, location, passenger_rating, payment_preference, userID } = req.body;
    const sql = 'INSERT INTO passenger (passengerID, location, passenger_rating, payment_preference, userID) VALUES (?, ?, ?, ?, ?)';
    db.query(sql, [passengerID, location, passenger_rating, payment_preference, userID], handleResponse(res));
});
app.get('/get_passenger_ids', (req, res) => {
    db.query('SELECT passengerID FROM passenger', (err, results) => {
        if (err) return res.status(500).json({ error: 'DB error' });
        res.json(results);
    });
});

app.get('/passenger/:id', (req, res) => {
    db.query('SELECT * FROM passenger WHERE passengerID = ?', [req.params.id], (err, results) => {
        if (err) return res.status(500).json({ error: 'DB error' });
        res.json(results[0]);
    });
});

app.post('/update_passenger', (req, res) => {
    const { passengerID, location, passenger_rating, payment_preference, userID } = req.body;
    db.query(
        'UPDATE passenger SET location = ?, passenger_rating = ?, payment_preference = ?, userID = ? WHERE passengerID = ?',
        [location, passenger_rating, payment_preference, userID, passengerID],
        handleResponse(res)
    );
});

app.post('/delete_passenger', (req, res) => {
    db.query('DELETE FROM passenger WHERE passengerID = ?', [req.body.passengerID], handleResponse(res));
});


/* ====================
    4. Vehicle
==================== */
// Add Vehicle
app.post('/submit_vehicle', (req, res) => {
    const { vehicle_id, model, capacity, availability, vehicle_type, child_seat, driver_id } = req.body;
    // IMPORTANT: Corrected column names to match your SQL schema in createTables
    const sql = 'INSERT INTO vehicle (vehicleID, model, capacity, availability, vehicle_type, Child_seat, driverID) VALUES (?, ?, ?, ?, ?, ?, ?)';
    db.query(sql, [vehicle_id, model, capacity, availability, vehicle_type, child_seat, driver_id], handleResponse(res));
});
app.get('/get_vehicle_ids', (req, res) => {
    // IMPORTANT: Corrected column name to match your SQL schema in createTables
    db.query('SELECT vehicleID FROM vehicle', (err, results) => {
        if (err) return res.status(500).json({ error: 'DB error' });
        res.json(results);
    });
});

app.get('/vehicle/:id', (req, res) => {
    // IMPORTANT: Corrected column name to match your SQL schema in createTables
    db.query('SELECT * FROM vehicle WHERE vehicleID = ?', [req.params.id], (err, results) => {
        if (err) return res.status(500).json({ error: 'DB error' });
        res.json(results[0]);
    });
});

app.post('/update_vehicle', (req, res) => {
    const { vehicle_id, model, capacity, availability, vehicle_type, child_seat, driver_id } = req.body;
    // IMPORTANT: Corrected column names to match your SQL schema in createTables
    db.query(
        'UPDATE vehicle SET model = ?, capacity = ?, availability = ?, vehicle_type = ?, Child_seat = ?, driverID = ? WHERE vehicleID = ?',
        [model, capacity, availability, vehicle_type, child_seat, driver_id, vehicle_id],
        handleResponse(res)
    );
});

app.post('/delete_vehicle', (req, res) => {
    // IMPORTANT: Corrected column name to match your SQL schema in createTables
    db.query('DELETE FROM vehicle WHERE vehicleID = ?', [req.body.vehicle_id], handleResponse(res));
});

/* ====================
    5. Ride
==================== */
// Add Ride
app.post('/submit_ride', (req, res) => {
    const { ride_id, pickup_location, dropoff_location, proximity, status, availability, booking_date, price, preference, driver_id, passenger_id, vehicle_id, promotion_id } = req.body;
    // IMPORTANT: Corrected column names to match your SQL schema in createTables
    const sql = 'INSERT INTO ride (rideID, pickup_location, dropoff_location, proximity, status, availability, booking_date, price, preference, driverID, passengerID, vehicleID, promotionID) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)';
    db.query(sql, [ride_id, pickup_location, dropoff_location, proximity, status, availability, booking_date, price, preference, driver_id, passenger_id, vehicle_id, promotion_id], handleResponse(res));
});
app.get('/get_ride_ids', (req, res) => {
    // IMPORTANT: Corrected column name to match your SQL schema in createTables
    db.query('SELECT rideID FROM ride', (err, results) => {
        if (err) return res.status(500).json({ error: 'DB error' });
        res.json(results);
    });
});

app.get('/ride/:id', (req, res) => {
    // IMPORTANT: Corrected column name to match your SQL schema in createTables
    db.query('SELECT * FROM ride WHERE rideID = ?', [req.params.id], (err, results) => {
        if (err) return res.status(500).json({ error: 'DB error' });
        res.json(results[0]);
    });
});

app.post('/update_ride', (req, res) => {
    const {
        ride_id, pickup_location, dropoff_location, proximity, status,
        availability, booking_date, price, preference,
        driver_id, passenger_id, vehicle_id, promotion_id
    } = req.body;

    const sql = `
        UPDATE ride SET pickup_location=?, dropoff_location=?, proximity=?, status=?, availability=?,
        booking_date=?, price=?, preference=?, driverID=?, passengerID=?, vehicleID=?, promotionID=?
        WHERE rideID=?
    `;
    db.query(sql, [
        pickup_location, dropoff_location, proximity, status, availability,
        booking_date, price, preference, driver_id, passenger_id, vehicle_id, promotion_id, ride_id
    ], handleResponse(res));
});

app.post('/delete_ride', (req, res) => {
    // IMPORTANT: Corrected column name to match your SQL schema in createTables
    db.query('DELETE FROM ride WHERE rideID = ?', [req.body.ride_id], handleResponse(res));
});


/* ====================
    6. Feedback
==================== */
// Add Feedback
app.post('/submit_feedback', (req, res) => {
    const { feedbackID, rideID, passengerID, driverID, rating, review, insights } = req.body;
    const sql = 'INSERT INTO feedback (feedbackID, rideID, passengerID, driverID, rating, review, insights) VALUES (?, ?, ?, ?, ?, ?, ?)';
    db.query(sql, [feedbackID, rideID, passengerID, driverID, rating, review, insights], handleResponse(res));
});
app.get('/get_feedback_ids', (req, res) => {
    db.query('SELECT feedbackID FROM feedback', (err, results) => {
        if (err) return res.status(500).json({ error: 'DB error' });
        res.json(results);
    });
});

app.get('/feedback/:id', (req, res) => {
    db.query('SELECT * FROM feedback WHERE feedbackID = ?', [req.params.id], (err, results) => {
        if (err) return res.status(500).json({ error: 'DB error' });
        res.json(results[0]);
    });
});

app.post('/update_feedback', (req, res) => {
    const { feedbackID, rideID, passengerID, driverID, rating, review, insights } = req.body;
    db.query(
        'UPDATE feedback SET rideID=?, passengerID=?, driverID=?, rating=?, review=?, insights=? WHERE feedbackID=?',
        [rideID, passengerID, driverID, rating, review, insights, feedbackID],
        handleResponse(res)
    );
});

app.post('/delete_feedback', (req, res) => {
    db.query('DELETE FROM feedback WHERE feedbackID = ?', [req.body.feedbackID], handleResponse(res));
});


/* ====================
    7. Vehicle Maintenance
==================== */
// Add Vehicle Maintenance
app.post('/submit_vehicle_maintenance', (req, res) => {
    // IMPORTANT: Corrected field names to match your SQL schema in createTables
    const { maintenance_id, vehicle_id, date_of_maintainence, cost, description, records } = req.body;
    const sql = 'INSERT INTO vehicle_maintenance (vehicle_maintenanceID, vehicleID, date_of_maintainence, description, records, cost) VALUES (?, ?, ?, ?, ?, ?)';
    db.query(sql, [maintenance_id, vehicle_id, date_of_maintainence, description, records, cost], handleResponse(res));
});
app.get('/get_maintenance_ids', (req, res) => {
    // IMPORTANT: Corrected column name to match your SQL schema in createTables
    db.query('SELECT vehicle_maintenanceID FROM vehicle_maintenance', (err, results) => {
        if (err) return res.status(500).json({ error: 'DB error' });
        res.json(results);
    });
});

app.get('/maintenance/:id', (req, res) => {
    // IMPORTANT: Corrected column name to match your SQL schema in createTables
    db.query('SELECT * FROM vehicle_maintenance WHERE vehicle_maintenanceID = ?', [req.params.id], (err, results) => {
        if (err) return res.status(500).json({ error: 'DB error' });
        res.json(results[0]);
    });
});

app.post('/update_maintenance', (req, res) => {
    // IMPORTANT: Corrected field names to match your SQL schema in createTables
    const { maintenance_id, vehicle_id, description, date_of_maintainence, records, cost } = req.body; // Changed maintenanceID to maintenance_id for consistency
    db.query(
        'UPDATE vehicle_maintenance SET vehicleID=?, description=?, date_of_maintainence=?, records=?, cost=? WHERE vehicle_maintenanceID=?',
        [vehicle_id, description, date_of_maintainence, records, cost, maintenance_id], // Used maintenance_id
        handleResponse(res)
    );
});

app.post('/delete_maintenance', (req, res) => {
    // IMPORTANT: Corrected column name to match your SQL schema in createTables
    // Frontend sends 'maintenance_id'
    db.query('DELETE FROM vehicle_maintenance WHERE vehicle_maintenanceID = ?', [req.body.maintenance_id], handleResponse(res));
});


/* ====================
    8. Ride History
==================== */
// Add Ride History
app.post('/submit_ride_history', (req, res) => {
    const { ride_history_id, passenger_id, driver_id, ride_id, journey } = req.body;
    const sql = 'INSERT INTO ride_history (RideHistoryID, passengerID, driverID, rideID, journey) VALUES (?, ?, ?, ?, ?)';
    db.query(sql, [ride_history_id, passenger_id, driver_id, ride_id, journey], handleResponse(res));
});
app.get('/get_ride_history_ids', (req, res) => {
    db.query('SELECT RideHistoryID FROM ride_history', (err, results) => {
        if (err) return res.status(500).json({ error: 'DB error' });
        res.json(results);
    });
});

app.get('/ride_history/:id', (req, res) => {
    db.query('SELECT * FROM ride_history WHERE RideHistoryID = ?', [req.params.id], (err, results) => {
        if (err) return res.status(500).json({ error: 'DB error' });
        res.json(results[0]);
    });
});

app.post('/update_ride_history', (req, res) => {
    const { ride_history_id, passenger_id, driver_id, ride_id, journey } = req.body;
    db.query(
        'UPDATE ride_history SET passengerID=?, driverID=?, rideID=?, journey=? WHERE RideHistoryID=?',
        [passenger_id, driver_id, ride_id, journey, ride_history_id],
        handleResponse(res)
    );
});

app.post('/delete_ride_history', (req, res) => {
    db.query('DELETE FROM ride_history WHERE RideHistoryID = ?', [req.body.ride_history_id], handleResponse(res));
});


/* ====================
    9. Payment
==================== */
// Add Payment
app.post('/submit_payment', (req, res) => {
    const { payment_id, ride_id, amount, payment_method, payment_status, payed_at } = req.body;
    const sql = 'INSERT INTO payment (paymentID, rideID, amount, payment_method, payment_status, payed_at) VALUES (?, ?, ?, ?, ?, ?)';
    db.query(sql, [payment_id, ride_id, amount, payment_method, payment_status, payed_at], handleResponse(res));
});
app.get('/get_payment_ids', (req, res) => {
    db.query('SELECT paymentID FROM payment', (err, results) => {
        if (err) return res.status(500).json({ error: 'DB error' });
        res.json(results);
    });
});

app.get('/payment/:id', (req, res) => {
    db.query('SELECT * FROM payment WHERE paymentID = ?', [req.params.id], (err, results) => {
        if (err) return res.status(500).json({ error: 'DB error' });
        res.json(results[0]);
    });
});

app.post('/update_payment', (req, res) => {
    // NOTE: Frontend sends payment_id, ride_id, amount, payment_method, payment_status, payed_at
    // Your SQL expects paymentID, rideID, amount, payment_method, payment_status, payed_at
    // Renamed parameters in destructuring to match frontend input names for clarity.
    const { payment_id, ride_id, amount, payment_method, payment_status, payed_at } = req.body;
    db.query(
        'UPDATE payment SET rideID=?, amount=?, payment_method=?, payment_status=?, payed_at=? WHERE paymentID=?',
        [ride_id, amount, payment_method, payment_status, payed_at, payment_id], // Ensure order matches SQL and use payment_id
        handleResponse(res)
    );
});

app.post('/delete_payment', (req, res) => {
    // Frontend sends 'payment_id'
    db.query('DELETE FROM payment WHERE paymentID = ?', [req.body.payment_id], handleResponse(res));
});

/* ====================
    10. Promotion (Discount)
==================== */
// Add Promotion
// CORRECTED ROUTE NAME from /submit_Discount to /submit_promotion
app.post('/submit_promotion', (req, res) => {
    const { promotion_id, promo_code, discount_percent, valid_from, valid_to, description, status } = req.body;
    const sql = 'INSERT INTO promotion (promotionID, promo_code, discount_percent, valid_from, valid_to, description, status) VALUES (?, ?, ?, ?, ?, ?, ?)';
    db.query(sql, [promotion_id, promo_code, discount_percent, valid_from, valid_to, description, status], handleResponse(res));
});
app.get('/get_promotion_ids', (req, res) => {
    db.query('SELECT promotionID FROM promotion', (err, results) => {
        if (err) return res.status(500).json({ error: 'DB error' });
        res.json(results);
    });
});

app.get('/promotion/:id', (req, res) => {
    db.query('SELECT * FROM promotion WHERE promotionID = ?', [req.params.id], (err, results) => {
        if (err) return res.status(500).json({ error: 'DB error' });
        res.json(results[0]);
    });
});

app.post('/update_promotion', (req, res) => {
    // NOTE: Frontend sends promotion_id, promo_code, discount_percent, valid_from, valid_to, description, status
    // Your SQL expects promo_code, discount_percent, valid_from, valid_to, description, status, promotionID
    // Renamed parameters in destructuring to match frontend input names for clarity.
    const { promotion_id, promo_code, discount_percent, valid_from, valid_to, description, status } = req.body;
    db.query(
        'UPDATE promotion SET promo_code=?, discount_percent=?, valid_from=?, valid_to=?, description=?, status=? WHERE promotionID=?',
        [promo_code, discount_percent, valid_from, valid_to, description, status, promotion_id], // Use promotion_id
        handleResponse(res)
    );
});

app.post('/delete_promotion', (req, res) => {
    // Frontend sends 'promotion_id'
    db.query('DELETE FROM promotion WHERE promotionID = ?', [req.body.promotion_id], handleResponse(res));
});


/* ====================
    11. Support Request
==================== */
app.get('/get_support_ids', (req, res) => {
    db.query('SELECT reqID FROM support_request', (err, results) => { // Table name 'support_request' (singular) and column name 'reqID'
        if (err) {
            console.error('Error fetching support IDs:', err); // Log the error on the server
            return res.status(500).json({ error: 'Failed to fetch support IDs from database.' });
        }
        // Ensure results are in the expected format (e.g., [{reqID: 'SR001'}, {reqID: 'SR002'}])
        res.json(results);
    });
});


// Add Support Request
app.post('/submit_support_request', (req, res) => {
    const { reqID, passengerID, rideID, driverID, description, status, submitted_at } = req.body;
    const sql = 'INSERT INTO support_request (reqID, passengerID, rideID, driverID, description, status, submitted_at) VALUES (?, ?, ?, ?, ?, ?, ?)';
    db.query(sql, [reqID, passengerID, rideID, driverID, description, status, submitted_at], handleResponse(res));
});

app.get('/support_request/:id', (req, res) => {
    // IMPORTANT: Corrected column name to match your SQL schema in createTables
    db.query('SELECT * FROM support_request WHERE reqID = ?', [req.params.id], (err, results) => {
        if (err) return res.status(500).json({ error: 'DB error' });
        res.json(results[0]);
    });
});

app.post('/update_support_request', (req, res) => {
    // NOTE: Frontend sends reqID, passengerID, rideID, driverID, description, status, submitted_at
    // Your SQL expects passengerID, rideID, driverID, description, status, submitted_at, reqID
    // Renamed parameters in destructuring to match frontend input names for clarity.
    const { reqID, passengerID, rideID, driverID, description, status, submitted_at } = req.body;
    db.query(
        'UPDATE support_request SET passengerID=?, rideID=?, driverID=?, description=?, status=?, submitted_at=? WHERE reqID=?',
        [passengerID, rideID, driverID, description, status, submitted_at, reqID],
        handleResponse(res)
    );
});

app.post('/delete_support_request', (req, res) => {
    // Frontend sends 'reqID'
    db.query('DELETE FROM support_request WHERE reqID = ?', [req.body.reqID], handleResponse(res));
});

// Start server
app.listen(port, () => {
    console.log(`RydeDB server running at http://localhost:${port}`);
});