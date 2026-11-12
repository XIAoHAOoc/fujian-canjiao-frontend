import { Injectable } from '@nestjs/common';
import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { PlaceKind } from '../../entities/PlaceKind';
import { CommonService } from '../common/common.service';
@Injectable()
export class PlaceKindService extends CommonService<PlaceKind> {
  @InjectRepository(PlaceKind)
  declare repository: Repository<PlaceKind>;
}
