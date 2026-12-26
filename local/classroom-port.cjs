const net = require('node:net');
const localPorts = [8080, 8081, 8082, 8084, 8085];

// Only listen on loopback for local launches. Do not connect to, stop, or
// repurpose an unrelated application that already owns the default port.
function available(port) {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', err => ['EACCES','EADDRINUSE'].includes(err.code) ? resolve(false) : reject(err));
    probe.listen({host:'127.0.0.1', port, exclusive:true}, () => probe.close(() => resolve(true)));
  });
}

async function classroomPort(lan, test = available) {
  if (lan) return 8080;
  for (const port of localPorts) if (await test(port)) return port;
  throw new Error('No local classroom port is available. Close other uses of 8080, 8081, 8082, 8084 or 8085 and try again.');
}

function browserOrigins(origin) {
  if (!origin) origin = 'http://127.0.0.1:8080';
  const url = new URL(origin);
  if (url.hostname !== '127.0.0.1') return ['http://127.0.0.1:8080','http://localhost:8080',origin];
  if (!localPorts.includes(Number(url.port)) || url.protocol !== 'http:' || url.origin !== origin) {
    throw new Error('Unsupported classroom origin.');
  }
  return [origin, 'http://localhost:' + url.port];
}

module.exports = { classroomPort, browserOrigins, localPorts };
