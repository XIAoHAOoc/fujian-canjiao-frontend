/*
https://docs.nestjs.com/interceptors#interceptors
*/
import { Injectable, NestInterceptor, ExecutionContext, CallHandler, Inject } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Request, Response } from 'express';
import { LogsService } from './logs.service';

function getClientIp(req) {
  return (
    req.headers['x-real-ip'] ||
    req.headers['x-forwarded-for'] ||
    req.connection.remoteAddress ||
    req.socket.remoteAddress ||
    req.connection.socket.remoteAddress
  );
}

@Injectable()
export class LogsInterceptor implements NestInterceptor {
  @Inject(LogsService)
  private readonly logsService: LogsService;

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const type = context.getType().toString();

    const ctx = context.switchToHttp();
    const req = ctx.getRequest<Request>();
    const res = ctx.getResponse<Response>();

    if (type === 'http') {
      const { originalUrl, method, params, query, body, headers } = req;
      const user = <any>req.user;
      const { statusCode, locals } = res;

      const requestTime = new Date();
      const now = Date.now();

      return next.handle().pipe(
        tap((data) => {
          const response = { statusCode, data, user };

          if (user?.username) {
            const { username, owner } = user;

            if (
              (req.method != 'GET' &&
                !/^\/(routes|menus|frontends|apps|apis|openapi|themes|components|.*\/list)/.test(
                  req.path
                )) ||
              req.path === '/check_login' ||
              req.path === '/logout'
            ) {
              let description: string;
              let data: any = {};

              if (req.path === '/logout') {
                description = '退出登录';
              } else if (req.path === '/login') {
                description = '登录';
              } else if (req.path === '/check_login') {
                description = '令牌登录';
              } else if (req.path === '/users') {
                if (method === 'POST') {
                  description = body.id ? '修改用户' : '新增用户';
                }
                if (method === 'DELETE') {
                  description = '删除用户';
                }
              }

              if (req.path != '/login') {
                data = body;
                if (data.password) {
                  delete data.password;
                }
              }

              this.logsService.save({
                username: username,
                owner: owner,
                referer: req.get('referer'),
                description,
                method: req.method,
                ip: getClientIp(req),
                url: req.path,
                body: Object.keys(data).length > 0 ? JSON.stringify(body) : undefined,
                result: statusCode == 200 || statusCode == 201 ? '成功' : statusCode
              });
            }
          }

          // console.log(statusCode, user);
        })
      );
    } else {
      return next.handle().pipe(tap((data) => null));
    }
  }
}
