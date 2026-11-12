import { CACHE_MANAGER, Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

import { Cache } from 'cache-manager';
import { randomBytes, scryptSync } from 'crypto';

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,

    @Inject(CACHE_MANAGER) private cacheManager: Cache
  ) {}

  genSalt() {
    return randomBytes(16);
  }

  hashPassword(realPassword: string, salt: any) {
    return scryptSync(realPassword, salt, 64);
  }

  verifyPassword(password: string, salt: string, hashPwd: string) {
    if (password && salt && hashPwd) {
      // console.log(password, salt, scryptSync(password, Buffer.from(salt, 'hex'), 64).toString('hex'));
      return scryptSync(password, Buffer.from(salt, 'hex'), 64).equals(Buffer.from(hashPwd, 'hex'));
    }
  }
}
