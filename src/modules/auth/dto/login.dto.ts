import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({ description: '用户名', required: true, example: 'test' })
  username: string;

  @ApiProperty({ description: '密码', required: true, example: '123456' })
  password: string;

  @ApiProperty({
    description: '域',
    required: false,
    example: 'cq.scet.com.cn'
  })
  owner: string;
}
