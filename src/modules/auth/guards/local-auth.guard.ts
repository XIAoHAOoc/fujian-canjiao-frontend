import { ExecutionContext, HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Request, Response } from 'express';
import { privateDecrypt, constants } from 'crypto';
import config from 'src/config';

@Injectable()
export class LocalAuthGuard extends AuthGuard('local') {
  canActivate(context: ExecutionContext) {
    const req: Request = context.switchToHttp().getRequest();
    const res: Response = context.switchToHttp().getResponse();
    const { data, captcha }: any = req.body || {};

    const privateKey = {
      key: config.privateKey,
      padding: constants.RSA_PKCS1_PADDING
    };

    let ticket: { captcha: string; iat: number; exp: number; tid: string };

    if (req.headers.ticket) {
      const buf = Buffer.from(<string>req.headers.ticket, 'base64');
      const decryptData = privateDecrypt(privateKey, buf);

      if (decryptData) {
        try {
          ticket = JSON.parse(decryptData.toString());
        } catch (error) {
          console.error(error);
        }

        if (ticket && (Date.now() > ticket.exp || ticket.tid != req.cookies.tid)) {
          throw new HttpException(`验证码失效`, 511);
        }
      }
    }

    res.clearCookie('tid');

    // 不区分大小写，怕领导嫌烦
    if (ticket && String(captcha).toLowerCase() !== String(ticket.captcha).toLowerCase()) {
      throw new HttpException(`验证码错误`, 512);
    }

    // 解密用户登陆信息
    if (req.body.data) {
      const buf = Buffer.from(data, 'base64');
      const decryptData = privateDecrypt(privateKey, buf);

      if (decryptData) {
        const user = JSON.parse(decryptData.toString());
        req.body = user;
      }
    }

    return super.canActivate(context);
  }
}
