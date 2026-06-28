# Field Inspection Management System (FIMS)

FIMS is a production-ready, full-stack web application designed for managing field inspections. It is composed of a Node.js + Express backend server, a React.js client frontend, a PostgreSQL database, Nginx static/proxy configurations, PM2 process management, and automated backup/deployment scripts.

---

## 🛠️ Technology Stack

- **Frontend**: React.js, React Router v6, Axios, Lucide React Icons, Vanilla CSS Glassmorphic design.
- **Backend**: Node.js, Express.js, PostgreSQL (`pg` pool client), Multer file uploads, Puppeteer PDF generation.
- **Security**: Helmet, CORS with credentials validation, express-rate-limit (stricter limiters for auth endpoints), salt-rounds 12 bcrypt hashing, parameterized SQL queries.
- **Logging**: Morgan middleware logging access requests to `/server/logs/access.log` and errors to `/server/logs/error.log`.
- **Deployment**: Nginx, PM2, Let's Encrypt (Certbot).

---

## 📂 Project Structure

```text
fim-app/
├── client/                  (React frontend)
│   ├── public/              (HTML boilerplate, fonts)
│   ├── src/                 (Components, pages, API services, contexts)
│   ├── .env.example         (Frontend env template)
│   └── package.json         (Frontend dependencies)
├── server/                  (Node.js backend)
│   ├── config/              (Database connection pool)
│   ├── controllers/         (Auth, Admin, Engineer, Client logs logic)
│   ├── middleware/          (Rate limiters, Auth, Multer validators)
│   ├── routes/              (Express API routers)
│   ├── uploads/             (Local image storage directory)
│   ├── pdfs/                (Local generated PDF storage directory)
│   ├── db/
│   │   └── schema.sql       (Database initialization script)
│   ├── scripts/
│   │   └── backup.sh        (Daily Postgres and uploads backup)
│   ├── .env.example         (Backend env template)
│   └── package.json         (Backend dependencies)
├── nginx/
│   └── fim-app.conf         (Nginx server configuration blocks)
├── deploy.sh                (Bash automated deployment script)
├── ecosystem.config.js      (PM2 process configurations)
└── README.md                (System guide)
```

---

## 💻 Local Development Setup

### Prerequisites
1. Install [Node.js (v18 or higher)](https://nodejs.org/).
2. Install [PostgreSQL](https://www.postgresql.org/) and ensure it is running.

### 1. Database Setup
Create a PostgreSQL database named `fimapp`:
```bash
# Connect to PostgreSQL shell
psql -U postgres

# In PostgreSQL shell run:
CREATE DATABASE fimapp;
CREATE USER fimuser WITH PASSWORD 'yourpassword';
GRANT ALL PRIVILEGES ON DATABASE fimapp TO fimuser;
\q

# Run the schema script to create tables and indexes:
psql -U fimuser -d fimapp -h localhost -f server/db/schema.sql
```

### 2. Backend Environment Config
Copy the environment template and edit with your local configurations:
```bash
cp server/.env.example server/.env
```
Update `server/.env`:
- `DATABASE_URL=postgresql://fimuser:yourpassword@localhost:5432/fimapp`
- `JWT_SECRET=any_random_cryptographic_secret_key`
- `GOOGLE_MAPS_API_KEY=your_google_maps_geocoding_api_key` (Optional for local testing; returns coordinates string if empty)
- `CLIENT_URL=http://localhost:3000`

### 3. Frontend Environment Config
Copy the environment template:
```bash
cp client/.env.example client/.env
```
Update `client/.env`:
- `REACT_APP_API_URL=http://localhost:5000/api`
- `REACT_APP_GOOGLE_MAPS_KEY=your_optional_maps_key`

### 4. Install Dependencies & Run

#### Backend Server:
```bash
cd server
npm install
npm run dev
```
*Note: On initial boot, the backend automatically seeds a default **Super Admin** account:*
- **Email**: `admin@fimapp.com`
- **Password**: `adminpassword`

#### Frontend Client:
```bash
cd client
npm install
npm start
```
The React app will open on [http://localhost:3000](http://localhost:3000).

---

## 🚪 Authentication & Roles testing

### 1. Super Admin
- Navigate to `/admin/login`.
- Input `admin@fimapp.com` and `adminpassword` to log in.
- Create engineer accounts, template sequences, and review inspections.

### 2. Client Login (OTP Workflow)
- Navigate to `/login`.
- Enter your mobile number (e.g. `9876543210`) and click **Send OTP**.
- **Mock OTP verification**: Check the running console logs of the **backend server**. The mock OTP code will be logged as follows:
  ```text
  ========================================
  [MOCK OTP] Mobile: 9876543210 | OTP: 123456
  ========================================
  ```
- Enter the printed OTP code on the login page to verify. On success, an account is auto-created for the mobile number if it doesn't already exist.

### 3. Field Engineer
- Admin registers the Engineer first (assigning Name, ID, Mobile, and Password).
- Navigate to `/engineer/login`.
- Enter the assigned Engineer ID (e.g. `ENG-101`) and password to log in.
- Launch inspections, record GPS tagged photos, save drafts, and submit reports.

---

## 🚀 Ubuntu Server Setup (DigitalOcean Deployment)

Perform the following steps on your Ubuntu 22.04 LTS target server:

### Step 1 - Update server
```bash
sudo apt update && sudo apt upgrade -y
```

### Step 2 - Install Node.js 18
```bash
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs
```

### Step 3 - Install PostgreSQL
```bash
sudo apt install postgresql postgresql-contrib -y
sudo systemctl start postgresql
sudo systemctl enable postgresql
```

### Step 4 - Create database and user
```bash
sudo -u postgres psql
# In PostgreSQL CLI:
CREATE DATABASE fimapp;
CREATE USER fimuser WITH PASSWORD 'your_secure_db_password';
GRANT ALL PRIVILEGES ON DATABASE fimapp TO fimuser;
\q
```

### Step 5 - Install PM2 globally
```bash
sudo npm install -g pm2
```

### Step 6 - Install Nginx
```bash
sudo apt install nginx -y
sudo systemctl start nginx
sudo systemctl enable nginx
```

### Step 7 - Install Certbot (SSL certificate manager)
```bash
sudo apt install certbot python3-certbot-nginx -y
```

### Step 8 - Clone project repository
Clone your code to the designated deployment location:
```bash
sudo mkdir -p /var/www/fim-app
sudo chown -R $USER:$USER /var/www/fim-app
git clone your-repo-url /var/www/fim-app
cd /var/www/fim-app
```

### Step 9 - Setup environment files
Copy and populate backend and frontend environment files:
```bash
cp server/.env.example server/.env
nano server/.env
# Input your production database URL, JWT secrets, and Google geocode keys.

cp client/.env.example client/.env
nano client/.env
# Input your production backend URL (e.g. https://yourdomain.com/api).
```

### Step 10 - Install OS-level dependencies for Puppeteer
Puppeteer requires specific GUI/chromium packages to run headlessly on Ubuntu. Run:
```bash
sudo apt install -y gconf-service libasound2 libatk1.0-0 libc6 libcairo2 libcups2 libdbus-1-3 libexpat1 libfontconfig1 libgcc1 libgconf-2-4 libgdk-pixbuf2.0-0 libglib2.0-0 libgtk-3-0 libnspr4 libpango-1.0-0 libpangocairo-1.0-0 libstdc++6 libx11-6 libx11-xcb1 libxcb1 libxcomposite1 libxcursor1 libxdamage1 libxext6 libxfixes3 libxi6 libxrandr2 libxrender1 libxss1 libxtst6 ca-certificates fonts-liberation libnss3 lsb-release xdg-utils wget
```

### Step 11 - Run the deploy script
Configure execution permissions and launch:
```bash
# Link the Nginx config first
sudo ln -s /var/www/fim-app/nginx/fim-app.conf /etc/nginx/sites-enabled/fim-app
sudo rm -f /etc/nginx/sites-enabled/default

# Run the deployment orchestrator
chmod +x deploy.sh
./deploy.sh
```

### Step 12 - Setup SSL with Let's Encrypt
```bash
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com
# Follow the Certbot prompt to redirect traffic and install keys.
```

### Step 13 - Setup PM2 startup scripts
Ensure PM2 automatically launches on server reboot:
```bash
pm2 startup
# Copy and run the command printed by the terminal, then:
pm2 save
```
Visit your application at `https://yourdomain.com`.

---

## 💾 Automating Backups
The backup script `/server/scripts/backup.sh` is ready. To automate database backups and uploads archiving daily at midnight, configure a cron job:
```bash
crontab -e

# Add the following line at the bottom:
0 0 * * * /bin/bash /var/www/fim-app/server/scripts/backup.sh >> /var/log/fim-backup.log 2>&1
```
Backups will be written to `/backups/` and older ones (+30 days) will be purged.
