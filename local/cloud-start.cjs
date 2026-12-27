'use strict';

// Cloud entry point for the existing classroom release. The original Next
// pages, assets, Express handlers, MariaDB schema and account flow remain intact.
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const path = require('node:path');
const fs = require('node:fs/promises');

function required(env, name, min = 1, max = Infinity) {
  const value = env[name];
  if (typeof value !== 'string' || value.trim().length < min || value.length > max)
    throw new Error('Required setting: ' + name);
  return value;
}
function port(value, name) {
  if (!/^\d+$/.test(String(value)) || !Number.isInteger(Number(value)) ||
      Number(value) < 1 || Number(value) > 65535) throw new Error('Invalid port: ' + name);
  return Number(value);
}
function cloudConfiguration(env) {
  const value = env.FJCJ_PUBLIC_ORIGIN || (env.RAILWAY_PUBLIC_DOMAIN && 'https://' + env.RAILWAY_PUBLIC_DOMAIN);
  let origin;
  try {
    const url = new URL(value);
    const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if ((!loopback && url.protocol !== 'https:') ||
        !['http:', 'https:'].includes(url.protocol) ||
        url.username || url.password || url.pathname !== '/' || url.search || url.hash)
      throw new Error('invalid');
    origin = url.origin;
  } catch {
    throw new Error('FJCJ_PUBLIC_ORIGIN must be an HTTPS origin without a path (HTTP only on loopback).');
  }
  const database = required(env, 'FJCJ_DB_NAME', 1, 64);
  if (!/^[A-Za-z0-9_]+$/.test(database)) throw new Error('Invalid FJCJ_DB_NAME');
  const dbUser = required(env, 'FJCJ_DB_USER', 1, 128);
  if (dbUser.toLowerCase() === 'root') throw new Error('Use a dedicated MariaDB application account, not root.');
  const dbPassword = required(env, 'FJCJ_DB_PASSWORD', 16);
  const adminPassword = required(env, 'FJCJ_ADMIN_PASSWORD', 16, 128);
  const jwtSecret = required(env, 'FJCJ_JWT_SECRET', 48);
  if (new Set([dbPassword, adminPassword, jwtSecret]).size !== 3)
    throw new Error('Database, administrator and session secrets must be distinct.');
  const dataDir = required(env, 'FJCJ_DATA_DIR');
  if (!path.isAbsolute(dataDir) || path.resolve(dataDir) === path.parse(dataDir).root)
    throw new Error('FJCJ_DATA_DIR must be an absolute persistent-data directory.');
  const webPort = port(env.PORT || '8080', 'PORT');
  if (webPort === 8083) throw new Error('PORT must not be the internal API port 8083.');
  return {
    webPort,
    origin,
    dataDir,
    db: {
      host: required(env, 'FJCJ_DB_HOST'),
      port: port(env.FJCJ_DB_PORT || '3306', 'FJCJ_DB_PORT'),
      user: dbUser, password: dbPassword, database,
      timezone: 'Z', connectionLimit: 10, charset: 'utf8mb4', connectTimeout: 5000
    },
    config: {
      database, jwtSecret, adminPassword, origins: [origin],
      attachmentDir: path.join(dataDir, 'uploads'),
      teachingMediaRoot: path.join(dataDir, 'teaching-media'),
      webHost: new URL(origin).hostname,
      webPort: Number(new URL(origin).port) || (origin.startsWith('https:') ? 443 : 80),
      mapTileUrl: env.FJCJ_MAP_TILE_URL || undefined,
      mapAttribution: env.FJCJ_MAP_ATTRIBUTION || undefined
    }
  };
}

const transient = new Set(['ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'EAI_AGAIN', 'ENOTFOUND', 'PROTOCOL_CONNECTION_LOST']);
async function awaitDatabase(pool, attempts = 45, sleep = ms => new Promise(resolve => setTimeout(resolve, ms))) {
  for (let i = 0; i < attempts; i++) {
    try { await pool.query('SELECT 1'); return; }
    catch (error) {
      if (!transient.has(error.code) || i === attempts - 1) throw error;
      await sleep(2000);
    }
  }
}
async function main() {
  const {webPort, dataDir, db, config} = cloudConfiguration(process.env);
  await fs.mkdir(dataDir, {recursive: true});
  await Promise.all([config.attachmentDir, config.teachingMediaRoot].map(dir => fs.mkdir(dir, {recursive: true})));
  const mysql = require('mysql2/promise');
  const {createApp, initializeSchema} = require('./server.cjs');
  const pool = mysql.createPool(db);
  let api, web, stopping = false;
  async function stop(exitCode = 0) {
    if (stopping) return;
    stopping = true;
    // Stop accepting HTTP work before ending the database pool.
    if (web && web.exitCode === null && web.signalCode === null) web.kill('SIGTERM');
    const deadline = setTimeout(() => process.exit(1), 15000);
    deadline.unref();
    await Promise.allSettled([
      api && new Promise(resolve => api.close(resolve)),
      web && web.exitCode === null && web.signalCode === null && once(web, 'exit')
    ]);
    await pool.end().catch(() => {});
    clearTimeout(deadline);
    process.exitCode = exitCode;
  }
  process.once('SIGTERM', () => void stop());
  process.once('SIGINT', () => void stop());
  try {
    await awaitDatabase(pool);
    await initializeSchema(pool, config);
    if (stopping) return;
    const app = createApp(pool, config);
    api = app.listen(8083, '127.0.0.1');
    await once(api, 'listening');
    web = spawn(process.execPath, [
      require.resolve('next/dist/bin/next'), 'start', 'next', '-H', '0.0.0.0', '-p', String(webPort)
    ], {
      cwd: path.resolve(__dirname, '..'),
      env: {
        ...process.env, NODE_ENV: 'production', LOCAL_MODE: 'true',
        LOCAL_API_URL: 'http://127.0.0.1:8083', basePath: '/app', assetPrefix: '/app',
        distDir: '.next-classroom', NEXT_TELEMETRY_DISABLED: '1'
      },
      stdio: 'inherit'
    });
    api.on('error', error => { console.error('Teaching API stopped:', error.code || 'API_ERROR'); void stop(1); });
    web.once('error', error => { console.error('Next.js stopped:', error.code || 'SPAWN_ERROR'); void stop(1); });
    web.once('exit', (code, signal) => {
      if (!stopping) { console.error('Next.js exited:', code ?? signal); void stop(code || 1); }
    });
    console.log('Classroom API and original Next.js production server started.');
  } catch (error) {
    console.error('Classroom startup failed:', error.code || 'STARTUP_ERROR');
    await stop(1);
  }
}
if (require.main === module) main().catch(error => {
  // Configuration errors are generated above and contain names, not secret values.
  console.error('Classroom startup failed:', error.message);
  process.exitCode = 1;
});
module.exports = {cloudConfiguration, awaitDatabase};
