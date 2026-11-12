import { CACHE_MANAGER, Controller, Get, Inject, Req, Res } from '@nestjs/common';

import { AppService } from './app.service';
// import { AuthService } from './modules/auth/auth.service';
import { Server } from 'ws';
import { AuthService } from './modules/auth/auth.service';

import { ModuleRef } from '@nestjs/core';
import { ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';

import { parse } from 'url';

import { nextServerHandle } from './next.app';

// import { SmsService } from './modules/sms/sms.service';
import { Cache } from 'cache-manager';
// import { MobileAuthGuard } from './modules/auth/guards/mobile-auth.guard';
// import { LogsInterceptor } from './modules/logs/logs.interceptor';

@ApiTags('登录和账户')
@Controller()
export class AppController {
  // @WebSocketServer()
  server: Server;

  // constructor(
  //   private readonly appService: AppService,
  //   private readonly authService: AuthService,
  // ) {}
  constructor(
    private moduleRef: ModuleRef,
    private readonly service: AppService,
    private readonly authService: AuthService,
    // private readonly smsService: SmsService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache
  ) {}

  @Get('app/login')
  async nextappLogin(@Req() req: Request, @Res() res: Response) {
    const { url } = req;
    const parsedUrl = parse(url.replace('/app', '') || '/', true);
    await nextServerHandle(req, res, parsedUrl);
  }

  @Get(['_next/*', '__nextjs_original-stack-frame'])
  async _next(@Req() req: Request, @Res() res: Response) {
    const { url } = req;
    const basePath = process.env.basePath || '';
    const urlString = basePath + url.replace('/app', '');
    const parsedUrl = parse(urlString || '/', true);
    await nextServerHandle(req, res, parsedUrl);
  }

  @Get(['app', 'app/*'])
  async nextapp(@Req() req: Request, @Res() res: Response) {
    const { url } = req;

    const basePath = process.env.basePath || '';
    const urlString = basePath + url?.replace?.('/app', '');
    const parsedUrl = parse(urlString || '/', true);

    if (urlString.length > 0) {
      req.url = parsedUrl.path;
    }

    await nextServerHandle(req, res, parsedUrl);
  }
}
