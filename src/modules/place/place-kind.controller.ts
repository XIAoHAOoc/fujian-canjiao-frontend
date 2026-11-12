import { Controller } from '@nestjs/common';
import { PlaceKindService } from './place-kind.service';
import { CommonController } from '../common/common.controller';
import { ApiTags } from '@nestjs/swagger';
import { ControllerMetadata } from 'src/decorator/decorator';
@ApiTags('位置类型')
@ControllerMetadata('位置类型')
@Controller('place/kinds')
export class PlaceKindController extends CommonController<PlaceKindService> {
  constructor(readonly service: PlaceKindService) {
    super(service);
  }
}
