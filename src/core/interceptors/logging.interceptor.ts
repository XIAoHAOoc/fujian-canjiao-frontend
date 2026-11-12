/*
https://docs.nestjs.com/interceptors#interceptors
*/

import { Injectable, NestInterceptor, ExecutionContext, CallHandler, Inject } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Request, Response } from 'express';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';
import { Logger } from 'winston';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  @Inject(WINSTON_MODULE_PROVIDER)
  private readonly logger: Logger;

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    // console.log('Before...', context.getType().toString());
    const contextType = context.getType().toString();

    const ctx = context.switchToHttp();
    const req = ctx.getRequest<Request>();
    const res = ctx.getResponse<Response>();

    // console.log(req);

    // contextType;
    if (contextType === 'http') {
      const { originalUrl, method, params, query, body, headers, user } = req;
      const { statusCode, locals } = res;

      const requestTime = new Date();

      const now = Date.now();
      return next.handle().pipe(
        tap((data) => {
          const response = { statusCode, data, user };

          // console.log(statusCode, user);
        })
      );
    } else if (contextType === 'graphql') {
      return next.handle().pipe(
        tap((data) => {
          this.logger.http('asdasd');
          this.logger.info({ contextType, statusCode: res.statusCode });
        })
      );
    } else {
      return next.handle().pipe(tap((data) => null));
    }
  }
}
