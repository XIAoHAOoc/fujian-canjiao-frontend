const fs = require('fs');
const path = require('path');
const net = require('net');
const configFile = path.resolve(__dirname, '../.local/config.json');
if (!fs.existsSync(configFile)) { console.log('Local project is not initialized.'); process.exit(0); }
const config = JSON.parse(fs.readFileSync(configFile, 'utf8'));
const socket = net.connect(`\\\\.\\pipe\\fjcj-local-${config.instanceId}`);
socket.setTimeout(5000, () => { console.error('Stop request timed out.'); socket.destroy(); process.exitCode = 1; });
socket.on('connect', () => socket.write(JSON.stringify({ action: 'stop', token: config.controlToken }) + '\n'));
socket.on('data', data => { if (data.toString().includes('stopping')) console.log('Local teaching services are stopping.'); });
socket.on('error', err => {
  if (['ENOENT', 'ECONNREFUSED'].includes(err.code)) console.log('Local teaching services are not running.');
  else { console.error(err.message); process.exitCode = 1; }
});
