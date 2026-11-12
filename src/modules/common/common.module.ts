// 自动为实体类创建controller和service的模块
import { Controller, DynamicModule, Injectable, Module, Type, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import * as path from 'path';
import { dataSourceOptions } from 'src/app-data-source';
import { RolesGuard } from 'src/common/guards/roles.guard';

import { DataSource, Repository } from 'typeorm';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CommonController } from './common.controller';
import { CommonService } from './common.service';
import { AuthMiddleware } from './middleware/common.middleware';
import { TreeController } from './tree.controller';
import { TreeService } from './tree.service';

export function createClass<T extends CommonService<any>>({
  path,
  entity,
  name,
  dataSource = undefined
}): Type<any> {
  @Injectable()
  class EntityService extends CommonService<any> {
    @InjectRepository(entity)
    declare repository: Repository<T>;
  }

  @ApiTags(name)
  @Controller(path)
  @ApiBearerAuth()
  // @UseGuards(JwtAuthGuard)
  class EntityController extends CommonController<EntityService> {
    constructor(protected readonly service: EntityService) {
      super(service);
    }
  }

  if (dataSource) {
    @Module({
      imports: [TypeOrmModule.forFeature([entity], dataSource)],
      controllers: [EntityController],
      providers: [EntityService],
      exports: [EntityService]
    })
    class EntityModule { }
    return EntityModule;
  } else {
    @Module({
      imports: [TypeOrmModule.forFeature([entity])],
      controllers: [EntityController],
      providers: [EntityService],
      exports: [EntityService]
    })
    class EntityModule { }
    return EntityModule;
  }
}

export function createClass2<T extends TreeService<any>>({
  path,
  entity,
  name,
  dataSource = undefined
}): Type<any> {
  @Injectable()
  class EntityService extends TreeService<any> {
    @InjectRepository(entity)
    declare repository: Repository<T>;
  }

  @ApiTags(name)
  @Controller(path)
  @ApiBearerAuth()
  // @UseGuards(JwtAuthGuard)
  class EntityController extends TreeController<EntityService> {
    constructor(protected readonly service: EntityService) {
      super(service);
    }
  }

  if (dataSource) {
    @Module({
      imports: [TypeOrmModule.forFeature([entity], dataSource)],
      controllers: [EntityController],
      providers: [EntityService],
      exports: [EntityService]
    })
    class EntityModule { }
    return EntityModule;
  } else {
    @Module({
      imports: [TypeOrmModule.forFeature([entity])],
      controllers: [EntityController],
      providers: [EntityService],
      exports: [EntityService]
    })
    class EntityModule { }
    return EntityModule;
  }
}

@Module({})
export class CommonModule {
  static async forRoot({ entities }: { entities?: string[] }): Promise<DynamicModule> {
    const appDataSource = new DataSource({
      ...dataSourceOptions,
      entities: [path.resolve(__dirname, '../../entities/**/*{.ts,.js}')],
      synchronize: false,
      logging: false
    });

    await appDataSource.initialize();

    const entityModules = appDataSource.entityMetadatas
      .map((entityMetadata) => {
        const { tableName, name, propertiesMap } = entityMetadata;
        if (entities.includes(name)) {
          if (propertiesMap['parentName']) {
            const entityModule = createClass2({
              // path: tableName.replace(/_/g, '-'),
              path: name.replace(/([A-Z])/g, (a, $1, index) => index > 0 ? '-' + $1.toLowerCase() : $1.toLowerCase()),
              entity: entityMetadata.target,
              name
            });
            return entityModule;
          } else {
            const entityModule = createClass({
              // path: tableName.replace(/_/g, '-'),
              path: name.replace(/([A-Z])/g, (a, $1, index) => index > 0 ? '-' + $1.toLowerCase() : $1.toLowerCase()),
              entity: entityMetadata.target,
              name
            });
            return entityModule;
          }
        }
      })
      .filter((entityMetadata) => entityMetadata);

    await appDataSource.destroy();

    return {
      module: CommonModule,
      imports: entityModules
    };
  }
}
