/*
https://docs.nestjs.com/controllers#controllers
*/
import { Controller, UseGuards } from '@nestjs/common';

import { ApiTags } from '@nestjs/swagger';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CommonController } from '../common/common.controller';
import { LogsService } from './logs.service';

@ApiTags('操作日志')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('logs')
export class LogsController extends CommonController<LogsService> {
  constructor(protected readonly service: LogsService) {
    super(service);
  }
}
