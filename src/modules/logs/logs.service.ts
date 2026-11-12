/*
https://docs.nestjs.com/providers#services
*/

import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Log } from 'src/entities/Log';
import { Repository } from 'typeorm';
import { CommonService } from '../common/common.service';

@Injectable()
export class LogsService extends CommonService<Log> {
  @InjectRepository(Log)
  declare repository: Repository<Log>;
}
