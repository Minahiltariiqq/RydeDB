

### 1. **Set Up Your Database**

* **open MySQL Server** 
* **Create the database** 

  ```sql
  CREATE DATABASE dbName;
  ```
* **Create all tables** (`user`, `driver`, `passenger`, `vehicle`, `ride`, `feedback`, `vehicle_maintenance`, `ride_history`, `payment`, `Discount`, `support_request`) with the appropriate columns, matching the field names and types expected by your server.

  Example for the `user` table:

  ```sql
  CREATE TABLE user (
    userID VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100),
    phoneNo VARCHAR(20),
    Email VARCHAR(100)
  );
  ```
* Do this for all 11 entities, ensuring **column names and types** match those used in your routes.

---

### 2. **Configure Database Credentials**

* In `server.js`, make sure the `db` connection config matches your MySQL setup:

  ```js
  const db = mysql.createConnection({
    host: '127.0.0.1',  // or your DB host
    user: 'root',       // your DB user
    password: '',       // your DB password
    database: ''        // your db name
  });
  ```

---

### 3. **Run Your Node.js Server**

* Make sure you have **Node.js and npm installed**.
* In your project folder, run:

  ```
  npm init -y
  npm install express mysql2 body-parser
  ```
* Start the server:

  ```
  node server.js
  ```
* Your server should now be running on `http://localhost:3000`.

---

### 4. **Test Your API Endpoints**

* Use your forms or API tools like **Postman** or **curl** to test Add, Update, and Delete requests.
* Check if data is properly inserted, updated, or deleted in your database.

---



### Summary:

| Step               | What to do                          |
| ------------------ | ----------------------------------- |
| 1. Database Setup  | Create database and tables          |
| 2. DB Config       | Match MySQL credentials in code     |
| 3. Run Server      | Start your Node.js server           |
| 5. Test API        | Use Postman or browser forms        |

---


