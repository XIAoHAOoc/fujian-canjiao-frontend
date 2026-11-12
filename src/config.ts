import dotenv from 'dotenv';

dotenv.config();

export default {
  jwt: {
    secret: process.env.jwtSecret || 'LbVN4YfcV84qgbqM2',
    secret2: process.env.jwtSecret2 || undefined, // 兼容v1key
    expiresIn: process.env.jwtExpiresIn || '7 days'
  },
  privateKey: Buffer.from(process.env.PRIVATE_KEY, 'base64').toString(),
  publicKey: Buffer.from(process.env.PUBLIC_KEY, 'base64').toString()
};
