import {
  CACHE_MANAGER,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Inject,
  Injectable
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Request, Response } from 'express';
import { privateDecrypt, constants } from 'crypto';
import { Cache } from 'cache-manager';
import config from 'src/config';

@Injectable()
export class MobileAuthGuard extends AuthGuard('local') {
  @Inject(CACHE_MANAGER) cacheManager: Cache;

  async canActivate(context: ExecutionContext): Promise<any> {
    const req: Request = context.switchToHttp().getRequest();
    const { phone, ticket, code }: any = req.body || {};

    const privateKey = {
      key: config.privateKey,
      padding: constants.RSA_PKCS1_PADDING
    };

    const key = `sms:${phone}`;
    const data: string = await this.cacheManager.get(key);
    const decodeData = data && privateDecrypt(privateKey, Buffer.from(data, 'base64'));
    const obj = decodeData && JSON.parse(decodeData.toString());

    if (!data) {
      throw new HttpException(`短信验证码失效，请重新获取`, 518);
    }

    if (obj.ticket !== ticket) {
      throw new HttpException(`短信验证码失效，请重新获取`, 518);
    }

    if (code !== obj.code) {
      throw new HttpException(`验证码错误`, 519);
    }

    await this.cacheManager.del(key);

    return true;
  }
}
