# RydeDB

A full stack ride hailing management system built with Node.js, Express and MySQL.

## Overview

RydeDB models the core operations of a ride hailing platform — managing users, drivers, passengers, vehicles, rides, payments, promotions, feedback and support requests — through a clean web interface backed by a relational database. The server automatically creates its own database tables on startup so setup only requires an empty MySQL database.

## Features

- User, driver and passenger management
- Ride creation and ride history tracking
- Vehicle and vehicle maintenance tracking
- Payments and promotions
- Feedback and support requests
- Tables are created automatically on first run

## Tech Stack

- Backend: Node.js, Express
- Database: MySQL (via mysql2)
- Middleware: body-parser, cors
- Frontend: HTML, CSS, JavaScript

## Getting Started

1. Clone the repo: git clone https://github.com/Minahiltariiqq/RydeDB.git
2. Install dependencies: npm install
3. Create a MySQL database named coursedb
4. Set DB_HOST, DB_USER, DB_PASSWORD and DB_NAME if your MySQL is not on the defaults (127.0.0.1, root, no password, coursedb)
5. Start the server: node server.js
6. Open http://localhost:3000

## Sample data

Without a database the app opens with made-up records, so it can be tried straight away. Changes made in that mode are not saved.

## Deployment

Runs on Vercel. It reads DB_* variables, or the TIDB_* variables added by the TiDB Cloud integration.

## License

ISC
