#!/bin/bash

# Exit immediately if any command fails
set -e

echo "=== Starting Field Inspection Management System Deployment ==="

# Step 1: Pull latest changes
echo "Step 1: Pulling latest changes from git..."
# git pull origin main (uncomment in actual repository setup)

# Load environment variables
if [ -f server/.env ]; then
  echo "Loading server environment variables..."
  export $(grep -v '^#' server/.env | xargs)
else
  echo "WARNING: server/.env file not found. Database URL and client URL might be missing."
fi

# Step 2: Install server dependencies
echo "Step 2: Installing server dependencies..."
cd server
npm install --production
cd ..

# Step 3: Install client dependencies
echo "Step 3: Installing client dependencies..."
cd client
npm install
cd ..

# Step 4: Build React App
echo "Step 4: Building React frontend..."
cd client
npm run build
cd ..

# Step 5: Setup build folder structure and copy files
echo "Step 5: Setup deployment web folder..."
sudo mkdir -p /var/www/fim-app/client
sudo cp -r client/build /var/www/fim-app/client/

# Step 6: Run database migrations
echo "Step 6: Running database migrations (schema.sql)..."
if [ -n "$DATABASE_URL" ]; then
  # Inject schema into Postgres using the database URL
  psql "$DATABASE_URL" -f server/db/schema.sql
else
  echo "WARNING: DATABASE_URL not set. Skipping schema execution. Ensure DB tables are configured manually."
fi

# Step 7: Restart process manager
echo "Step 7: Restarting PM2 process cluster..."
pm2 startOrGracefulReload ecosystem.config.js --env production
pm2 save

# Step 8: Reload web server
echo "Step 8: Reloading Nginx configuration..."
sudo nginx -t
sudo nginx -s reload

# Step 9: Success message
echo "=== FIMS Deployment Successful ==="
if [ -n "$CLIENT_URL" ]; then
  echo "Visit your application at: $CLIENT_URL"
else
  echo "Visit your application at: https://yourdomain.com"
fi
