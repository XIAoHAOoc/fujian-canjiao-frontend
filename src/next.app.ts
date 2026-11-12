import next from 'next';
import dotenv from 'dotenv';

import nextConfig from '../next/next.config';

dotenv.config();
const isProduction = process.env.NODE_ENV === 'production';

export const nextServer =
  isProduction &&
  next({
    dev: !isProduction,
    // dev: false,
    dir:process.env.nextDir ?? process.cwd() + '/next',
    conf: {
      ...nextConfig
    }
  });

export const nextServerHandle = nextServer ? nextServer.getRequestHandler() : () => null;
