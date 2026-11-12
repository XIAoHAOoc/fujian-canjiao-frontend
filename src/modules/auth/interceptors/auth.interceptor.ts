import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class AuthInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    console.log('Before...');

    const now = Date.now();
    const httpArgumentsHost = context.switchToHttp();

    const req = httpArgumentsHost.getRequest<Request>();
    const res = httpArgumentsHost.getResponse<Response>();
    const { owner, username, isAdmin, isGlobalAdmin } = <any>req.user;

    // 为接口添加owner
    if (!isGlobalAdmin && Object.keys(req.query).length > 0 && !req.query.owner) {
      if (/\/(list|export)$/.test(req.path) === false) {
        if (req.method == 'GET') {
          // 附加owner
          if (!req.query.owner && owner && username) {
            req.query.owner = owner;
            // req.query.owner = `${owner}/${username}`;
            req.query.organization = `${owner}`;
          }
        }
        if (req.method == 'POST') {
          if (!req.body.owner && owner && username) {
            req.body.owner = owner;
            // req.body.owner = `${owner}/${username}`;
          }
        }
      }
    }

    return next.handle().pipe(tap(() => console.log(`After... ${Date.now() - now}ms`)));
  }
}
