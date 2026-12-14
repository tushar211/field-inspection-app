module.exports = {
  apps: [
    {
      name: "fim-app",
      script: "server/index.js",
      instances: 1,
      exec_mode: "fork",
      watch: false,
      max_memory_restart: "450M",
      autorestart: true,
      env_production: {
        NODE_ENV: "production",
        PORT: 5000
      }
    }
  ]
};
