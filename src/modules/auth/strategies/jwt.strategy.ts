import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthService } from '../auth.service';
import jwt from 'jsonwebtoken';

const millisecondsPerDay = 24 * 60 * 60 * 1000;
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly authService: AuthService, ...args: any[]) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      // secretOrKey,
      secretOrKeyProvider: (req: any, token: string, done: any) => {
        if (args) {
          if (Array.isArray(args)) {
            for (const secret of args) {
              jwt.verify(token, secret, (err: any) => {
                if (!err) {
                  done(null, secret);
                }
              });
            }
            return;
          } else {
            return done(null, args[0]);
          }
        } else {
          return done(new Error('Invalid key'));
        }
      }
    });
  }

  //  验证token，返回req.user
  async validate(payload: any) {
    console.log(payload);

    if (payload.pwdExp) {
      const passwordExpLeft = payload.pwdExp - Date.now();
      if (passwordExpLeft <= 0) {
        return {
          ...payload,
          error: 'password_expired' // 密码过期
        };
      } else if (passwordExpLeft <= millisecondsPerDay * 10) {
        return {
          ...payload,
          msg: `密码还有${Math.floor(
            passwordExpLeft / millisecondsPerDay
          )}天过期，过期后将被限制访问，请尽快前往账户设置修改密码`,
          error: 'expiring_password' //
        };
      }
    } else if (payload.username) {
      return {
        ...payload
      };
    } else {
      throw new UnauthorizedException(null, 'token验证失败，登录失败！');
    }
  }
}
