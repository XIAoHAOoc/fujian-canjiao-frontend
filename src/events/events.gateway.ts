import {
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsResponse
} from '@nestjs/websockets';
import { from, Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { WebSocketServer as Server } from 'src/common/wss';

@WebSocketGateway()
export class EventsGateway {
  // @WebSocketServer()
  server: Server;

  sadasdasd = 'sdasdasd';

  constructor() {
    console.log(this.server);
    // setInterval
    // this.server.clients.forEach((c) => {});
  }

  @SubscribeMessage('events')
  onEvent(client: any, data: any): Observable<WsResponse<number>> {
    return from([1, 2, 3]).pipe(map((item) => ({ event: 'events', data: item })));
  }
}
