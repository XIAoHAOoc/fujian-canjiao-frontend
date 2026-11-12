import { Logger } from '@nestjs/common';
import * as winston from 'winston';
import { WinstonModule, utilities as nestWinstonModuleUtilities } from 'nest-winston';

export const logger = winston.createLogger({
  format: winston.format.combine(winston.format.timestamp(), winston.format.json()),
  transports: [
    new winston.transports.File({
      silent: process.env.NODE_ENV !== 'production',
      filename: 'logs/error.log',
      level: 'error'
    })
  ]
});

process.on('uncaughtException', (ex) => {
  logger.error(ex.message);
  logger.on('finish', () => {
    process.exit(1);
  });
});

process.on('unhandledRejection', (reason) => {
  logger.error('unhandledRejection: ' + reason);
  logger.on('finish', () => {
    process.exit(1);
  });
});

export const nestLogger = {
  logger: WinstonModule.createLogger({
    format: winston.format.combine(
      // winston.format.label({ label: '' }),
      winston.format.timestamp(),
      winston.format.json()
    ),
    transports: [
      new winston.transports.Console({
        format: winston.format.combine(nestWinstonModuleUtilities.format.nestLike())
      }),
      new winston.transports.File({
        filename: 'logs/combined.log'
      }),
      new winston.transports.File({
        filename: 'logs/error.log',
        level: 'error'
      })
    ]
  })
};
