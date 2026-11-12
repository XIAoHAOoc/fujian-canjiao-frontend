import { ApiProperty, PartialType } from "@nestjs/swagger";
import { PlacePicture } from "src/entities/PlacePicture";
import { QueryCommonDto } from "./CommonDto";

// 分页列表
export class PlacePictureListDto extends QueryCommonDto { }

// id
export class PlacePictureIdDto {
    @ApiProperty({ description: 'ID', required: false, example: '' })
    id: string
}

// 保存数据
export class PlacePictureSaveDto extends PartialType(PlacePicture) { }

// 根据placeId地点查数据
export class PlacePictureOneByPlaceIdDto {
    @ApiProperty({ description: '地点', example: '' })
    placeId: string
}