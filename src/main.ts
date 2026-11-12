import dotenv from 'dotenv';

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Logger } from '@nestjs/common';

// import { WsAdapter } from '@nestjs/platform-ws';
import { WsAdapter } from './common/ws-adapter';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { WinstonModule, utilities as nestWinstonModuleUtilities } from 'nest-winston';
import { Transport, MicroserviceOptions } from '@nestjs/microservices';
import * as path from 'path';
import * as express from 'express';
import session from 'cookie-session';
import cookieParser from 'cookie-parser';
import { urlencoded, json } from 'express';
import { nextServer, nextServerHandle } from './next.app';
import * as winston from 'winston';

import { nestLogger } from './logger/logger';
import * as jwt from 'jsonwebtoken';

dotenv.config();

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule,
    process.env.NODE_ENV === 'production' ? nestLogger : {}
  );

  // const microserviceRedis = app.connectMicroservice<MicroserviceOptions>({
  //   transport: Transport.REDIS,
  //   options: {
  //     url: 'redis://localhost:6379'
  //   }
  // });

  app.use('/_next/webpack-hmr*', nextServerHandle);

  app.use(json({ limit: '50mb' }));
  app.use(urlencoded({ extended: true, limit: '50mb' }));

  app.use('/assets', express.static(path.resolve(process.cwd(), 'upload/assets')));
  app.use('/', express.static(path.resolve(process.cwd(), 'upload')));

  app.use(cookieParser());

  app.use(
    session({
      secret: 'scet123',
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        // secure: true,
        maxAge: 1000
      }
    })
  );

  // app.useWebSocketAdapter(new WsAdapter(app)); // 用标准的ws适配器会导致next.js无法热更新，ping，pong原因？？未找到原因

  app.enableCors({
    origin: [
      'http://127.0.0.1',
      'http://127.0.0.1:3000',
      'http://127.0.0.1:8080',
      'http://127.0.0.1:8081',
      'http://127.0.0.1:8082',
      'http://127.0.0.1:8687',
      'https://dev.scet.com.cn',
      'http://211.80.233.138'
    ],
    credentials: true,
    maxAge: 1000
  });

  const options = new DocumentBuilder()
    .setTitle('scet-source-tracing')
    .setDescription('溯源')
    .setVersion('3.0')
    // .addTag('cats')
    .addBearerAuth({
      in: 'header',
      type: 'http',
      bearerFormat: 'JWT',
      scheme: 'bearer'
    })

    .build();

  const document = SwaggerModule.createDocument(app, options);
  SwaggerModule.setup('swagger', app, document);

  const port = process.env.port || 8083;

  await app.startAllMicroservices(); // JWT登陆状态验证

  app.use((req, res, next) => {
    let { originalUrl, path } = req;

    if (
      originalUrl === '/login' ||
      originalUrl === '/login2' ||
      originalUrl === '/user' ||
      path === '/sysUser' ||
      path === '/sysLogin' ||
      path.indexOf('/test/') >= 0 ||
      path.indexOf('/app') >= 0
    ) {
      next();
    } else {
      if (req.headers.authorization) {
        const authHeader = req.headers.authorization;
        const token = authHeader.split(' ')[1];
        // 验证jwt
        jwt.verify(token, 'LbVN4YfcV84qgbqM2', (err, decoded) => {
          if (err) {
            console.log(err);
            res.status(500).json({ code: 500, msg: 'jwt must be provided' });
          } else {
            res.locals.username = decoded.username;
            next();
          }
        });
      } else {
        res.status(200).json({ code: 302, msg: 'jwt must be provided' });
      }
    }
  });

  await app.listen(port, '0.0.0.0', () => {
    Logger.log(
      `Nest server has started on port ${port}. Open http://localhost:${port} to see results`
    );
  });
}

if (nextServer) {
  nextServer
    .prepare()
    .then(() => bootstrap())
    .catch((err) => {
      console.log(err);
    });
} else {
  bootstrap();
}
