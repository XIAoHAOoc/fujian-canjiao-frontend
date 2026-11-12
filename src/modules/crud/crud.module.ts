/*
https://docs.nestjs.com/modules
*/

import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import path from 'path';
import { dataSourceOptions } from 'src/app-data-source';
import { DataSource } from 'typeorm';
import { createClass, createClass2 } from '../common/common.module';
@Module({})
export class CrudModule {
    static async forRoot(): Promise<DynamicModule> {
        const appDataSource = new DataSource({
            ...dataSourceOptions,
            entities: [path.resolve(__dirname, './entities/**/*{.ts,.js}')],
            synchronize: false,
            logging: false
        });

        await appDataSource.initialize();

        let tableComment = await appDataSource.query(`SELECT TABLE_COMMENT,TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = '${dataSourceOptions.database}';`);
        let tableCommentObject = Object.fromEntries(tableComment.map(({ TABLE_NAME, TABLE_COMMENT }) => { return [TABLE_NAME, TABLE_COMMENT] }));

        const entityModules = appDataSource.entityMetadatas
            .map((entityMetadata) => {
                const { tableName, name, propertiesMap } = entityMetadata;
                if (propertiesMap['parentName']) {
                    const entityModule = createClass2({
                        // path: tableName.replace(/_/g, '-'),
                        path: name.replace(/([A-Z])/g, (a, $1, index) => index > 0 ? '-' + $1.toLowerCase() : $1.toLowerCase()),
                        entity: entityMetadata.target,
                        name: tableCommentObject[tableName] || name
                    });
                    return entityModule;
                } else {
                    const entityModule = createClass({
                        // path: tableName.replace(/_/g, '-'),
                        path: name.replace(/([A-Z])/g, (a, $1, index) => index > 0 ? '-' + $1.toLowerCase() : $1.toLowerCase()),
                        entity: entityMetadata.target,
                        name: tableCommentObject[tableName] || name
                    });
                    return entityModule;
                }

            })
            .filter((entityMetadata) => entityMetadata);

        await appDataSource.destroy();

        return {
            module: CrudModule,
            imports: entityModules
        };
    }
}
