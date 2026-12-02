const { createHash } = require('node:crypto');
const { realpath } = require('node:fs/promises');
const net = require('node:net');

async function lockProject(root) {
  const hash = createHash('sha256').update((await realpath(root)).toLowerCase()).digest('hex').slice(0,24);
  const pipe = `\\\\.\\pipe\\fjcj-workspace-${hash}`;
  const server = net.createServer(socket=>socket.destroy());
  await new Promise((resolve,reject)=>{
    server.once('error',reject);
    server.listen(pipe,resolve);
  }).catch(error=>{
    if (error.code==='EADDRINUSE') throw new Error('此项目正在运行、启动或备份，请先关闭服务。');
    throw error;
  });
  server.unref();
  return ()=>server.close();
}

module.exports = {lockProject};
