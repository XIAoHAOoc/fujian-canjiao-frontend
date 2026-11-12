import { scryptSync, randomBytes } from 'crypto';

export function genSalt() {
  return randomBytes(16);
}

export function hashPassword(realPassword: string, salt: any) {
  return scryptSync(realPassword, salt, 64);
}

export function verifyPassword(password: string, salt: string, hashPwd: string) {
  // console.log(password, salt, scryptSync(password, Buffer.from(salt, 'hex'), 64).toString('hex'));
  return scryptSync(password, Buffer.from(salt, 'hex'), 64).equals(Buffer.from(hashPwd, 'hex'));
}
