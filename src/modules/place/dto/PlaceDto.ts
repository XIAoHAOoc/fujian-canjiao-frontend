import { ApiProperty, PickType } from "@nestjs/swagger";

// 查看坐标集合内坐标数据
export class PlaceCollectionIdDto {
    @ApiProperty({ description: '要删除的PlaceDirectory集合', example: '' })
    geoList: any
}

// 修改坐标集合标题
export class PlaceUpdateCollectionTitleDto {
    @ApiProperty({ description: '名称', example: '' })
    name: string

    @ApiProperty({ description: '集合Id', example: '' })
    collectionId: string
}

// 绑定类型
export class PlaceBindKindDto {
    @ApiProperty({ description: '坐标数据', example: '' })
    geoList: []

    @ApiProperty({ description: '类型KEY', example: '' })
    type: string
}