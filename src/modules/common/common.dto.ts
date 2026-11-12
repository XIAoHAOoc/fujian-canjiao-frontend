import { ApiProperty } from '@nestjs/swagger';

export class ArrayColumnSaveDto {
  @ApiProperty({ description: 'id', required: false, example: '' })
  id: number;

  @ApiProperty({ description: '添加项名称', required: false, example: '' })
  name: number;

  @ApiProperty({ description: '添加项的组织', required: false, example: '' })
  owner: string;

  @ApiProperty({
    description: '添加项的关联表的查找字段',
    required: false,
    default: 'name',
    example: ''
  })
  transferName: string;

  @ApiProperty({ description: '添加项的关联表', required: false, example: '' })
  transferTable: number;

  @ApiProperty({ description: '添加项的关联表的数组字段', required: false, example: '' })
  transferColumn: string;
}
