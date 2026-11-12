import { ApiProperty } from '@nestjs/swagger';

export class ListDto {
  @ApiProperty({ description: '列数', required: false, example: '' })
  size: number;

  @ApiProperty({ description: '升序/降序', required: false, example: '' })
  order: number;

  @ApiProperty({ description: '搜索内容', required: false, example: '' })
  fullsearch: string;

  @ApiProperty({ description: '是否使用正则', required: false, example: '' })
  regexp: number;

  @ApiProperty({ description: '自定需要的字段', required: false, example: '' })
  customSelection: string;

  @ApiProperty({ description: '实体', required: false, example: '' })
  entity: string;

  @ApiProperty({ description: '排除条件', required: false, example: '' })
  notIn: string;

  @ApiProperty({ description: '或', required: false, example: '' })
  orWhere: string;
}
