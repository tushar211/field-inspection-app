#!/bin/bash

# Exit immediately if any command fails
set -e

echo "=== Starting Field Inspection Management System Deployment ==="

# Load environment variables safely
if [ -f server/.env ]; then
  echo "Loading server environment variables..."
  set -a
  # shellcheck disable=SC1091
  source server/.env
  set +a
else
  echo "WARNING: server/.env file not found. Database URL and client URL might be missing."
fi

# Step 1: Install server dependencies
echo "Step 1: Installing server dependencies..."
cd server
npm install --omit=dev
cd ..

# Step 2: Install client dependencies & build React App
echo "Step 2: Installing client dependencies and building React frontend..."
cd client
npm install
npm run build
cd ..

# Step 3: Ensure deployment web folder exists if deploying from another directory
DEPLOY_ROOT="/var/www/fim-app"
CURRENT_ROOT="$(pwd)"
if [ "$CURRENT_ROOT" != "$DEPLOY_ROOT" ]; then
  echo "Step 3: Syncing build to $DEPLOY_ROOT/client/build..."
  sudo mkdir -p "$DEPLOY_ROOT/client/build"
  sudo rm -rf "$DEPLOY_ROOT/client/build"/*
  sudo cp -r client/build/* "$DEPLOY_ROOT/client/build/"
else
  echo "Step 3: Already inside $DEPLOY_ROOT; client/build is in place."
fi

# Step 4: Run database schema & migrations
echo "Step 4: Running database schema and migrations..."
if [ -n "$DATABASE_URL" ]; then
  psql "$DATABASE_URL" -f server/db/schema.sql
  node server/scripts/migrate-role-comments.js
else
  echo "WARNING: DATABASE_URL not set. Skipping schema execution. Ensure DB tables are configured manually."
fi

# Step 5: Restart process manager
echo "Step 5: Restarting PM2 process..."
pm2 startOrGracefulReload ecosystem.config.js --env production --update-env
pm2 save

# Step 6: Reload web server
echo "Step 6: Reloading Nginx configuration..."
sudo nginx -t
sudo systemctl reload nginx

# Step 7: Success message
echo "=== FIMS Deployment Successful ==="
if [ -n "$CLIENT_URL" ]; then
  echo "Visit your application at: $CLIENT_URL"
else
  echo "Visit your application at: https://yourdomain.com"
fi
