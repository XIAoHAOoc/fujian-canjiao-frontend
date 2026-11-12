import { ApiProperty } from '@nestjs/swagger';

export class UserDto {
  @ApiProperty({ description: '用户名', required: true, example: 'test' })
  username: string;

  @ApiProperty({ description: '用户id', required: true })
  userId?: string;

  @ApiProperty({
    description: '域',
    required: false,
    example: 'cq.scet.com.cn'
  })
  owner: string;
}
