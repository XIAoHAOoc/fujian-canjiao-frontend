import * as WebSocket from 'ws';

function noop(ws) {}

// 当客户端响应心跳包时
function heartbeat(x) {
  this.isAlive = true;
  console.log(x);
}

class Client extends WebSocket.WebSocket {
  isAlive: boolean;
  path: string;
  constructor(address: any, options?: any) {
    super(address, options);
  }
}

export class WebSocketServer extends WebSocket.Server {
  declare clients: Set<Client>;
  private static _instance: WebSocketServer;

  public static get instance() {
    return this._instance;
  }

  constructor(options?: WebSocket.ServerOptions, callback?: () => void) {
    super(options, callback);

    this.addListener('connection', (ws, req) => {
      const client = <Client>ws;
      client.isAlive = true;
      client.path = req.url;
      ws.on('pong', heartbeat);
    });

    const interval = setInterval(() => {
      this.clients.forEach((ws) => {
        console.log(ws.path);

        if (ws.isAlive === false) return ws.terminate();

        ws.isAlive = false;
        // eslint-disable-next-line @typescript-eslint/no-empty-function
        ws.ping(function noop(ws) {});
      });
    }, 3000);

    this.on('close', function close() {
      clearInterval(interval);
    });
  }

  public static createInstance(options?: WebSocket.ServerOptions, callback?: () => void) {
    this._instance = new WebSocketServer(options, callback);
    return this._instance;
  }

  broadcast(data, path) {
    this.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN && client.path === path) {
        client.send(data);
      }
    });
  }
}
