/*
https://docs.nestjs.com/modules
*/

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Place } from 'src/entities/Place';
import { PlaceCollection } from 'src/entities/PlaceCollection';
import { PlaceDirectory } from 'src/entities/PlaceDirectory';
import { PlaceKind } from 'src/entities/PlaceKind';
import { PlacePicture } from 'src/entities/PlacePicture';
import { PlaceKindController } from './place-kind.controller';
import { PlaceKindService } from './place-kind.service';
import { PlacePictureController } from './place-picture.controller';
import { PlacePictureService } from './place-picture.service';
import { PlaceController } from './place.controller';
import { PlaceService } from './place.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Place, PlaceCollection, PlaceKind, PlaceDirectory, PlacePicture])
  ],
  controllers: [PlaceController, PlacePictureController, PlaceKindController],
  providers: [PlaceService, PlacePictureService, PlaceKindService],
  exports: [PlaceService, PlacePictureService, PlaceKindService]
})
export class PlaceModule {}
