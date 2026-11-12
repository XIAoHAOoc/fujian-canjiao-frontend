import { CacheModule, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { utilities as nestWinstonModuleUtilities, WinstonModule } from 'nest-winston';
import * as winston from 'winston';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { CoreModule } from './core/core.module';
import { AuthModule } from './modules/auth/auth.module';
import { CommonModule } from './modules/common/common.module';

import * as redisStore from 'cache-manager-redis-store';
import type { RedisClientOptions } from 'redis';
import { dataSourceOptions } from './app-data-source';
import { LogsModule } from './modules/logs/logs.module';
import { PlaceModule } from './modules/place/place.module';
import { CrudModule } from './modules/crud/crud.module';
import { EmergencyManualModule } from './modules/emergency-manual/emergency-manual.module';

const { combine, timestamp, label, prettyPrint, json } = winston.format;

@Module({
  imports: [
    LogsModule,
    PlaceModule,
    EmergencyManualModule,
    // CacheModule.register({ isGlobal: true }),
    CacheModule.register<RedisClientOptions>({
      store: redisStore,
      // host: process.env.REDIS_HOST || 'localhost',
      // port: process.env.REDIS_POST || 6379,·
      password: process.env.REDIS_PASSWORD || undefined,
      url: process.env.REDIS_URL || 'redis://localhost:6379',
      isGlobal: true
    }),
    ConfigModule.forRoot({ isGlobal: true }),
    WinstonModule.forRoot({
      format: combine(
        // label({ label: 'right meow!' }),
        timestamp(),
        json()
      ),
      // options
      transports: [
        //
        // - Write all logs with level `error` and below to `error.log`
        // - Write all logs with level `info` and below to `combined.log`
        //
        new winston.transports.Console({
          format: winston.format.combine(
            winston.format.timestamp(),
            winston.format.ms(),
            nestWinstonModuleUtilities.format.nestLike()
          )
        }),
        new winston.transports.File({
          filename: 'logs/error.log',
          level: 'error'
        }),
        new winston.transports.File({ filename: 'logs/combined.log' })
      ]
    }),
    // GraphQLModule.forRoot({
    //   driver: ApolloDriver,
    //   autoSchemaFile: join(process.cwd(), 'src/schema.gql'),
    //   buildSchemaOptions: { dateScalarMode: 'timestamp' }
    // }),
    CoreModule,
    TypeOrmModule.forRoot({
      ...dataSourceOptions,
      autoLoadEntities: true
    }),

    AuthModule,

    CommonModule.forRoot({
      entities: []
    }),
    CrudModule.forRoot()
  ],
  controllers: [AppController],
  providers: [
    AppService,
    AuthModule
    // PrismaModule
  ],
  exports: [AppService, AuthModule]
})
export class AppModule { }
