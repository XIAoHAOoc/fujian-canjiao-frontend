import { ApiProperty } from "@nestjs/swagger"
// id
export class IdCommonDto {
    @ApiProperty({ description: 'ID', required: false, example: '' })
    id: string
}

// 查询分页列表
export class QueryCommonDto {
    @ApiProperty({ description: '列数', required: false, example: '' })
    size: number

    @ApiProperty({ description: '页码', required: false, example: '' })
    page: number

    @ApiProperty({ description: '排序字段', required: false, example: '' })
    sort: string

    @ApiProperty({ description: '升序/降序', required: false, example: '' })
    order: string

    @ApiProperty({ description: '全局搜索', required: false, example: '' })
    fullsearch: string

    @ApiProperty({ description: '额外搜索', required: false, example: '' })
    otherSelection: string

    @ApiProperty({ description: '关联表', required: false, example: '' })
    otherLeftJoin: string

    @ApiProperty({ description: '额外特殊数据', required: false, example: '' })
    otherOne: string
}

//  列表(去重)
export class QueryCommonDeWeightDto {
    @ApiProperty({ description: '列数', required: false, example: '' })
    size: number

    @ApiProperty({ description: '页码', required: false, example: '' })
    page: number

    @ApiProperty({ description: '排序字段', required: false, example: '' })
    sort: string

    @ApiProperty({ description: '升序/降序', required: false, example: '' })
    order: string

    @ApiProperty({ description: '全局搜索', required: false, example: '' })
    fullsearch: string

    @ApiProperty({ description: '去重参数', required: true, example: '' })
    groupColumn: string


}


// 查询分页列表
export class QueryCommonWithGroupDto {
    @ApiProperty({ description: '列数', required: false, example: '' })
    size: number

    @ApiProperty({ description: '页码', required: false, example: '' })
    page: number

    @ApiProperty({ description: '排序字段', required: false, example: '' })
    sort: string

    @ApiProperty({ description: '升序/降序', required: false, example: '' })
    order: string

    @ApiProperty({ description: '全局搜索', required: false, example: '' })
    fullsearch: string

    @ApiProperty({ description: '表头位置需要多演示的参数名', required: true, example: '' })
    groupColumn: string

    @ApiProperty({ description: '需要展示哪个字段的参数', required: true, example: '' })
    showColumn: string

    @ApiProperty({ description: '左边展示的字段参数', required: true, example: '' })
    mainColumn: string


}

// 查询表头(带分组)
export class ColumnsWithGroupDto {

    @ApiProperty({ description: '表头位置需要多演示的参数名', required: true, example: '' })
    groupColumn: string

    @ApiProperty({ description: '需要展示哪个字段的参数', required: true, example: '' })
    showColumn: string

}

// 筛选下拉项
export class DropdownDto {

    @ApiProperty({ description: '需要筛选的字段名', required: true, example: '' })
    groupColumn: string

}

// 搜索
export class SearchCommonDto {
    @ApiProperty({ description: '名称', required: false, example: '' })
    name: string

    @ApiProperty({ description: '关联表', required: false, example: '' })
    relation: string

    @ApiProperty({ description: '字段', required: false, example: '' })
    query: string
}

// 保存
export class SaveCommonDto {

}