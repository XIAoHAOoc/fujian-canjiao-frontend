/*
https://docs.nestjs.com/modules
*/

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LogsController } from './logs.controller';
import { LogsService } from './logs.service';
import { Log } from 'src/entities/Log';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { LogsInterceptor } from './logs.interceptor';

@Module({
  imports: [TypeOrmModule.forFeature([Log])],
  controllers: [LogsController],
  providers: [LogsService, { provide: APP_INTERCEPTOR, useClass: LogsInterceptor }],
  exports: [LogsService]
})
export class LogsModule {}
