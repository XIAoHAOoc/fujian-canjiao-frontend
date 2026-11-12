import { SetMetadata } from '@nestjs/common';

export const ControllerMetadata = (data: any) => SetMetadata('controllerMetadata', data);
