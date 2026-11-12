import { pick } from 'lodash';
import { getSelectMetadata } from 'src/decorator/ArrayColumn';
import { customNanoid } from 'src/utils/nanoidUtil';
import { In, IsNull, Like, Not, SelectQueryBuilder } from 'typeorm';
import { BaseService } from './base.service';

const leftJoinAndMap = (
  reloations,
  selections = [],
  queryBuilder: SelectQueryBuilder<any>,
  mainRepo,
  mainAlias = 'p'
) => {
  reloations?.forEach?.(
    ({ name, joinColumnName, referencedColumnName, type, alias, map, select }) => {
      if (!selections.includes(`${name}`)) {
        if (select) {
          selections.push(...select);
        } else {
          selections.push(`${alias || name}`);
        }

        if (type === 'manyToMany') {
          queryBuilder.leftJoinAndMapMany(
            `${map === false ? '' : mainAlias + '.'}${alias || name}`,
            name,
            alias || name,
            `${alias || name}.${referencedColumnName} = ${joinColumnName}`
          );
        } else if (type === 'manyToMany2') {
          // selections.push('CasbinRule2.v0');

          queryBuilder.leftJoin(
            name,
            alias || name,
            `${alias || name}.${referencedColumnName} = ${joinColumnName}`
          );

          queryBuilder.leftJoinAndMapMany(
            // `${map === false ? '' : mainAlias + '.'}${alias || name}2`,
            `p.lk`,
            (qb) => {
              return qb
                .select(['GROUP_CONCAT(v1) as CasbinRule_id', `${alias || name}2` + '.v0 as v0'])
                .from(name, `${alias || name}2`)
                .groupBy('v0')
                .addGroupBy('v2');
            },
            `${alias || name}2`,
            `${alias || name}2.${referencedColumnName} = ${joinColumnName}`
          );
        } else {
          queryBuilder.leftJoinAndMapOne(
            `${map === false ? '' : mainAlias + '.'}${alias || name}`,
            name,
            alias || name,
            `${alias || name}.${referencedColumnName} = ${joinColumnName}`
          );
        }
      }
    }
  );
};

export class CommonService<T> extends BaseService<T> {
  /**
   * 列表
   * @date 2021-08-17
   * @param {any} params:any
   * @param {any} options?:{withTags?:boolean;exclude?:string[];join?:any}
   * @returns {any}
   */
  async list(
    params: any,
    options?: { exclude?: string[]; join?: any; where?: string },
    user?: any
  ) {
    const {
      size,
      order,
      fullsearch,
      regexp,
      customSelection,
      entity,
      notIn,
      orWhere,
      andWhere,
      notWhere,
      excludeCols,
      transfer,
      join,
      between
    } = params;

    let { page, sort } = params;

    let selection = [];

    let resultCount = 0;

    const { exclude } = options || {};

    const manyToManys = [];

    
    const repo = entity
      ? this.repository.manager.connection.getRepository(entity)
      : this.repository;

      
    console.log(this.repository);

    const qb = repo.createQueryBuilder('p');


    const metaData = repo.metadata;

    const dbType = metaData.connection.options.type;

    const columns = metaData.columns;

    // 列中文名
    columns.forEach((col) => {
      const { propertyName, comment, relationMetadata, type, isPrimary } = col;

      if (
        (comment?.indexOf?.('~') >= 0 &&
          propertyName != 'levels' &&
          propertyName != 'seq' &&
          propertyName != 'id') ||
        propertyName === 'password' ||
        propertyName === 'salt'
      ) {
        return;
      }

      if (type === 'simple-json') {
        const entityName = propertyName.replace(/s$/, '');
        const repo2 = repo.manager.getRepository(entityName);
        try {
          if (repo2) {
            const mmap = repo2.metadata.propertiesMap;
            const name = mmap['username'] || mmap['name'] || mmap['id'];

            qb.leftJoinAndMapMany(
              `p.${entityName}List`,
              entityName,
              entityName,
              `JSON_CONTAINS(p.${propertyName},CONCAT('"',${entityName}.${name},'"'),'$')`
            );

            const propNames = [
              'owner',
              'name',
              'username',
              'id',
              'nickname',
              'realname',
              'displayName',
              'title'
            ];

            propNames.forEach((propName) => {
              if (repo2.metadata.propertiesMap[propName]) {
                selection.push(`${entityName}.${propName}`);
              }
            });

            selection.push(`p.${propertyName}`);
          }
        } catch (error) {
          console.log(error);
        }
      } else if (!relationMetadata) {
        selection.push(`p.${propertyName}`);
      } else {
        if (propertyName === 'owner') {
          selection.push(`p.owner`);
        }
      }
    });

    if (notIn) {
      const subQuery = repo.manager.connection
        .createQueryBuilder(notIn.target, 'x')
        .select('x.' + notIn.id)
        .where(`x.${notIn.propName} = '${notIn.val}'`)
        .getQuery();

      qb.where(`p.id NOT IN (${subQuery})`);
    }

    // 自定义的左连接表
    if (join) {
      leftJoinAndMap(join, selection, qb, repo, entity && '');
    }

    // 自动连接定义好的多对一关系
    metaData.manyToOneRelations.forEach(
      ({ joinColumns, propertyName, inverseEntityMetadata, isEager, isTreeParent }) => {
        joinColumns.forEach((col) => {
          if (!selection.includes(`p.${col.propertyName}`)) {
            // selection.push(`p.${col.propertyName}`);
          }
          if (isEager === true) {
            // 左联对象 && propertyName != 'parent'
            if (propertyName != col.givenDatabaseName) {
              if (!selection.includes(`${propertyName}`)) {
                selection.push(`${propertyName}`);

                ['title', 'displayName'].forEach((item) => {
                  if (
                    inverseEntityMetadata.propertiesMap[item] &&
                    metaData.propertiesMap[inverseEntityMetadata.name + item.toUpperCase()]
                  ) {
                    selection.push(`${propertyName}.${item}`);
                  }
                });

                // 在entity id comment加~，可能会导致distinctAlias
                qb.leftJoinAndMapOne(
                  `p.${propertyName}`,
                  inverseEntityMetadata.name,
                  `${propertyName}`,
                  `${propertyName}.${col.referencedColumn.propertyName} = p.${col.givenDatabaseName}`
                );
              }
            }
          } else {
            if (propertyName != col.givenDatabaseName) {
              if (!selection.includes(`${propertyName}`)) {
                inverseEntityMetadata.columns.forEach((inverseCol) => {
                  if (
                    inverseCol?.comment?.indexOf?.('~') < 0 &&
                    !metaData.propertiesMap[
                    inverseEntityMetadata.name + inverseCol.propertyName.toUpperCase()
                    ]
                  ) {
                    selection.push(`${propertyName}.${inverseCol.propertyName}`);
                  }
                });

                // 在entity id comment加~，可能会导致distinctAlias
                qb.leftJoinAndMapOne(
                  `p.${propertyName}`,
                  inverseEntityMetadata.name,
                  `${propertyName}`,
                  `${propertyName}.${col.referencedColumn.propertyName} = p.${col.givenDatabaseName}`
                );
              }
            }
          }

          if (col.propertyName != propertyName) {
            // selection.push(`p.${propertyName}`);
          }
        });
      }
    );

    // 多租户数据隔离
    if (selection.includes('p.owner')) {
      if (!user?.isGlobalAdmin) {
        if (params?.['owner']?.length) {
          qb.andWhere(`p.owner = '${params.owner}'`); // 多租户
        } else {
          if (user?.isAdmin) {
            qb.andWhere(`p.owner = 'built-in'`);
            qb.orWhere(`p.owner = ''`);
            qb.orWhere(`p.owner is null`);
          } else if (user?.owner) {
            if (selection.includes('organization')) {
              qb.andWhere(
                `CASE (SELECT is_master from organization WHERE name = '${user?.owner}') WHEN 1 THEN p.owner <> 'built-in' ELSE p.owner = '${user?.owner}' END`
              );
            } else {
              qb.andWhere(`p.owner = '${user?.owner}'`);
            }
          }
        }
      }
    }

    // 自动连接定义好的多对多关系
    // >> 该逻辑仅用于在查询时关联 @ManyToMany 的表，并没有展示其余字段
    metaData.manyToManyRelations.forEach((x) => {
      const { inverseEntityMetadata, propertyName, propertyPath } = x;
      const tableName = inverseEntityMetadata.tableName
      inverseEntityMetadata.primaryColumns.forEach(({ propertyName: primaryPropertyName }) => {
        const key = `${inverseEntityMetadata.tableName}${primaryPropertyName.replace(/^\S/, (s) =>
          s.toUpperCase()
        )}`;

        // 兼容表名带下划线时，替换为驼峰
        let tableNameArray = tableName.split("")
        let upperCaseInNextOne = false
        let key2 = tableNameArray.reduce((previousValue, currentValue) => {
          currentValue = upperCaseInNextOne ? currentValue.toUpperCase() : currentValue
          if (currentValue === "_") {
            upperCaseInNextOne = true
            return `${previousValue}`
          }
          upperCaseInNextOne = false
          return `${previousValue}${currentValue}`
        })
        key2 = `${key2}${primaryPropertyName.replace(/^\S/, (s) =>
          s.toUpperCase()
        )}`

        if (params[key]) {
          qb.leftJoinAndSelect(`p.${propertyName}`, inverseEntityMetadata.tableName);
          selection.push(`${inverseEntityMetadata.tableName}.${primaryPropertyName}`);
          manyToManys.push({
            key: `p_${inverseEntityMetadata.tableName}.${key}`,
            value: params[key]
          });
          // !!!!!!!
          return
        }

        if (params[key2]) {
          qb.leftJoinAndSelect(`p.${propertyName}`, inverseEntityMetadata.tableName);
          selection.push(`${inverseEntityMetadata.tableName}.${primaryPropertyName}`);
          manyToManys.push({
            key: `${inverseEntityMetadata.tableName}_p.${key2}`,
            value: params[key2]
          });
        }
      });
    });

    if (exclude?.length > 0) {
      selection = selection.filter((item) => !exclude.find((ex) => `p.${ex}` === item));
    }

    if (excludeCols?.length > 0) {
      selection = selection.filter(
        (item) => item === 'id' || excludeCols.indexOf(item.replace('p.', '')) < 0
      );
    }

    if (customSelection) {
      selection = customSelection;
    }

    qb.select(selection);

    let regx = '=';
    if (regexp) {
      if (repo.metadata.connection.options.type === 'postgres') {
        regx = '~';
      } else {
        regx = 'REGEXP';
      }
    }

    // if (fullsearch) {
    //   Object.entries(params).forEach(([key, value]) => {
    //     const colmeta = metaData.findColumnWithPropertyName(key);
    //     if (colmeta) {
    //       if (colmeta.type === 'boolean') {
    //         value = value === '是' ? true : false;
    //       }
    //       qb.orWhere(`p.${key} ${regx} '${value}'`);
    //     }
    //   });
    // }

    Object.entries(params).forEach(([key, value]) => {
      const colmeta = metaData.findColumnWithPropertyName(key);

      if (colmeta && key != 'owner') {
        // 查询条件的值为数组时
        if (Array.isArray(value)) {
          if (colmeta.type === 'simple-json') {
            qb.andWhere(`p.${key} REGEXP '(${value.map((item) => `"${item}"`).join('|')})'`);
          } else {
            qb.andWhere({ [key]: In(value) });
          }
        } else if (colmeta?.type === 'boolean') {
          if (value === '是' || value === true) {
            value = 1;
          }
          if (value === '否' || value === false) {
            value = 0;
          }
          qb.andWhere(`p.${key} = ${value}`);
        } else if (value === null) {
          qb.andWhere(`p.${key} IS NULL`);
        } else {
          qb.andWhere(`p.${key} ${regx} '${value}'`);
        }
      } else if (key.indexOf('.') > 0) {
        qb.andWhere(`${key} ${regx} '${value}'`);
      }
    });

    manyToManys.forEach(({ key, value }) => {
      qb.andWhere(`${key} = '${value}'`);
    });

    if (fullsearch) {
      const subQuery = repo.createQueryBuilder('p2').select('p2.id');

      if (join) {
        // 自定义的左连接表
        leftJoinAndMap(
          join.map((item) => {
            return { ...item, type: undefined, map: false };
          }),
          [],
          subQuery,
          repo,
          'p2'
        );
      }

      Object.entries(fullsearch).forEach(([k, v]) => {
        const colmeta = metaData.findColumnWithPropertyName(k);
        if (colmeta) {
          if (k.indexOf('.') >= 0) {
            subQuery.orWhere(`${k} REGEXP '${v}'`);
          } else {
            subQuery.orWhere(`p2.${k} REGEXP '${v}'`);
          }
        }
      });

      qb.andWhere(`p.id IN (${subQuery.getQuery()})`);
    }

    if (orWhere) {
      qb.orWhere(pick(orWhere, Object.keys(metaData.propertiesMap)));
    }

    if (andWhere) {
      qb.andWhere(pick(andWhere, Object.keys(metaData.propertiesMap)));
    }

    // between = {propertyName,start,end}
    if (between) {
      if (between.start && between.end) {
        qb.andWhere(`p.${between.propertyName} between '${between.start}' and '${between.end}'`);
      } else if (between.start) {
        qb.andWhere(`p.${between.propertyName} >= '${between.start}'`);
      } else if (between.end) {
        qb.andWhere(`p.${between.propertyName} <= '${between.end}'`);
      }
    }

    if (notWhere) {
      Object.keys(notWhere).forEach((key) => {
        notWhere[key] = Not(notWhere[key]);
      });
      qb.andWhere(notWhere);
    }

    if (dbType === 'postgres') {
      resultCount = await qb.clone().distinct(true).getCount();
    }

    if (dbType === 'mariadb' || dbType === 'mysql') {
      const result = await qb.clone().select('count(*)', 'resultCount').getRawOne();
      resultCount = result.resultCount;
    }

    if (page > Math.ceil(resultCount / size)) {
      page = 1;
    }

    if (page > 0 && size > 0) {
      qb.skip((page - 1) * size);
    }

    if (size > 0) {
      qb.take(size);
    }

    // 结果排序
    if (typeof order === 'object') {
      Object.keys(order).forEach((key) => {
        if (!metaData.findColumnWithPropertyName(key)) {
          delete order[key];
        } else {
          order[`p.${key}`] = order[key];
          delete order[key];
        }
      });

      qb.orderBy(order);
    } else if (sort && order) {
      // 数组字段排序
      if (params.sortType === 'simple-json') {
        qb.addSelect(`JSON_EXTRACT(p.${sort},'$[0]')`, `${sort}_0`);
        qb.orderBy(`${sort}_0`, order);
      } else {
        sort = sort.indexOf('.') > 0 ? sort : 'p.' + sort;
        qb.orderBy(sort, order);
      }
    } else if (metaData.propertiesMap['createdAt']) {
      if (!selection.includes('p.createdAt')) {
        qb.addSelect('p.createdAt');
      }

      qb.orderBy('p.createdAt', 'ASC');
    } else if (metaData.propertiesMap['id']) {
      qb.orderBy('p.id', 'ASC');
    }

    if (customSelection) {
      const list = await qb.getRawMany();
      return { list, page: Number(page), size: Number(size) };
    } else {
      const [list, count] = await qb.getManyAndCount();
      return { list, total: count, page: Number(page), size: Number(size) };
    }
  }

  async fields(query, opts?: any) {
    const { id } = query;
    const metaData = this.repository.metadata;
    const columns = metaData.columns;
    const list = [];
    let obj: any = {};

    let data: any = {};
    const kv = Object.entries(query);

    // 查询记录
    if (id) {
      // 有id的话就顺便附上值，不用在one多一遍了
      data = await this.repository.findOne({ where: { id } });
    } else if ( kv && kv.length > 0) {
      const qb = this.repository.createQueryBuilder('qb');

      kv.forEach(([k, v], i) => {
        if (this.repository.metadata.propertiesMap[k]) {
          if (i === 0) {
            qb.where(`qb.${k} = '${v}'`);
          } else {
            qb.andWhere(`qb.${k} = '${v}'`);
          }
        }
      });

      data = await qb.getOne();
    }

    obj = data;

    if (obj && obj.owner === null && query.owner) {
      obj.owner = query.owner;
    }

    const relationIds = new Set();
    for (const { relationMetadata } of columns) {
      if (relationMetadata) {
        const relationId = relationMetadata.joinColumns[0].propertyName;
        relationIds.add(relationId);
      }
    }

    const propertiesMap = metaData.propertiesMap;
    for (const col of columns) {
      const { propertyName, isNullable, comment, isPrimary, isGenerated, relationMetadata, type } =
        col;
      console.log(`-------------------------------------------------------------`, propertyName);

      if (comment && comment.charAt(0) === '~' && propertyName != 'levels') {
        continue;
      }

      const option: any = {
        label: comment,
        name: propertyName,
        key: propertyName,
        isPrimary,
        isNullable,
        isGenerated,
        type,
        hidden: !comment || comment?.charAt?.(0) === '~'
      };

      if (propertyName === 'owner' && this.repository.manager.connection.getMetadata('Tenant')) {
        // 租户下拉
        const relationRepository = this.repository.manager.connection.getRepository('Tenant');

        const options = await relationRepository.findOneBy({
          name: data.owner
        });

        const option = {
          label: comment?.replace?.('~', ''),
          name: propertyName,
          key: propertyName,
          type: 'search',
          relation: undefined,
          relationTableName: 'Tenant',
          options: [options],
          value: data?.[propertyName]
        };

        list.push(option);
      } else if (propertyName === 'parentName') {
        const repo = this.repository;

        // 树结构的上级下拉框(antd treeselect数据格式)
        const idName = opts?.idName || 'name';

        const otherNames = [
          'name',
          'display_name as title',
          'title',
          'parent_id as pId',
          'parent_name as pId'
        ].filter((item) => repo.metadata.findColumnWithDatabaseName(item.replace(/ as.*/g, '')));

        const oqb = repo
          .createQueryBuilder()
          .select([`${idName} as id`, ...otherNames])
          .where({ [idName]: Not(IsNull()) });

        // 排除自身数据
        if (repo.metadata.findColumnWithPropertyName('id')) {
          oqb.andWhere(`id <> '${id}'`);
        }

        // 过滤子元素
        if (repo.metadata.propertiesMap['levels'] && (obj?.['levels'] || obj?.['name'])) {
          oqb.andWhere(`levels not like '${obj['levels'] || obj['name']}%'`);
          oqb.orWhere(`levels is null`);
        }

        // 关联查询
        if (Object.keys(query).length > 1) {
          repo.metadata.columns.forEach(({ databaseName, propertyName }) => {
            if (
              databaseName !== 'id' &&
              query[`${repo.metadata.tableName}.${propertyName}`] &&
              query[`${repo.metadata.tableName}.${propertyName}`].length > 0
            ) {
              oqb.andWhere(`${propertyName} = '${query[propertyName]}'`);
            }
          });
        }

        option.options = await oqb.getRawMany();

        if (isNullable && option.options) {
          if (
            repo.metadata.propertiesMap['parentId'] &&
            obj &&
            obj[col.referencedColumn.propertyName] &&
            obj.parentId
          ) {
            option.options = [
              {
                id: obj[col.referencedColumn.propertyName],
                name: obj['name'],
                title: obj['displayName'],
                pId: obj['parentId'],
                disabled: true,
                selectable: false,
                checkable: false
              },
              ...option.options
            ];
          } else {
            option.options = [...option.options];
          }
        }

        option.type = 'tree-select';

        list.push(option);
      } else if (propertyName === 'parentId' || propertyName === 'parentName') {
        if (!metaData.propertiesMap['parent']) {
          let options = [];
          try {
            const where: any = {};

            if (obj.id) {
              where.id = Not(obj.id);
            }
            if (obj.name) {
              where.name = Not(obj.name);
            }
            if (obj.name) {
              where.owner = obj.owner;
            }

            options = await this.repository.findBy(where);
          } catch (error) {
            console.log(error);
          }

          list.push({
            ...option,
            value: data?.[propertyName],
            type: 'select',
            options: options.map((item) => {
              return {
                id: propertyName === 'parentName' ? item.name : item.id,
                name: item.title || item.displayName || item.name
              };
            })
          });
        }
      } else if (type === 'simple-json') {
        // 多项选择
        try {
          const targetEntity = this.repository.metadata.target['prototype'];
          // 这是自定义的注解 @select 记得加上
          const selectMetadata = getSelectMetadata(targetEntity, propertyName) || {};

          const field: any = {
            ...option,
            value: data?.[propertyName],
            relationTableName: propertyName.replace(/s$/g, '')
          };

          const repo = this.repository.manager.connection.getRepository(
            selectMetadata?.target || field.relationTableName
          );

          const url = selectMetadata?.url || propertyName;

          // 多租户多组织
          if (repo.metadata.propertiesMap['owner']) {
            field.mode = 'multiple';
            field.type = 'search';
            // field.relationTableName = propertyName.replace(/s$/g, '');
            field.url = this.configService.get('ROOT_URL') + '/' + url;
            field.dataUrl = this.configService.get('ROOT_URL') + '/' + url;
            field.searchUrl = this.configService.get('ROOT_URL') + '/' + url + '/search';

            field.searchField =
              selectMetadata.name ||
              repo.metadata.propertiesMap['name'] ||
              repo.metadata.propertiesMap['username'];

            field.optionKey =
              selectMetadata.key ||
              repo.metadata.propertiesMap['username'] ||
              repo.metadata.propertiesMap['id'] ||
              repo.metadata.propertiesMap['name'];

            field.optionName =
              selectMetadata.name ||
              repo.metadata.propertiesMap['username'] ||
              repo.metadata.propertiesMap['title'] ||
              repo.metadata.propertiesMap['displayName'];
          } else {
            const entities = await repo.find({ select: ['id', 'name'] });
            field.options = entities.map((item) => {
              const xxx = Object.values(item);
              return { id: xxx[1], name: xxx[3] };
            });
          }

          list.push(field);
        } catch (error) {
          console.log(error);
        }
      } else if (metaData.propertiesMap['owner'] && propertyName === 'name') {
        list.push({
          ...option,
          value: data?.[propertyName] || metaData.tableName + '_' + customNanoid(6)
        });
      } else if (!relationMetadata) {
        list.push({
          ...option,
          value: data?.[propertyName]
        });
      }
    }

    // 一对多字段
    for (const relationMetadata of metaData.relationsWithJoinColumns) {
      const { joinColumns, inverseEntityMetadata, propertyName } = relationMetadata;

      if (propertyName === 'parent') {
        continue;
      }

      if (joinColumns.length === 1) {
        const joinColumn = joinColumns[0];
        const manyToOneRelations = inverseEntityMetadata.manyToOneRelations.reduce(
          (a, b) => [
            ...a,
            ...b.joinColumns
              .filter(({ propertyName }) => relationIds.has(propertyName))
              .map(({ propertyName }) => propertyName)
          ],
          []
        );

        // 找到@JoinColumn({ name: 'name', referencedColumnName: 'referencedColumnName' })中的name的column
        const customColumn = metaData.findColumnWithDatabaseName(joinColumn.givenDatabaseName);
        const comment = customColumn.comment || joinColumn.comment?.replace?.('标识名', '');
        const propertyName = customColumn.propertyName || joinColumn.propertyName;

        const relationRepository = this.repository.manager.connection.getRepository(
          relationMetadata.inverseEntityMetadata.name
        );

        const options = await relationRepository.findOneBy({
          [joinColumn.referencedColumn.propertyName]: data?.[propertyName]
        });

        const existOption = list.find((item) => item.name === propertyName);

        const option = {
          label: comment?.replace?.('~', ''),
          name: propertyName,
          key: propertyName,
          type: 'search',
          isNullable: customColumn.isNullable,
          relation: undefined,
          hasMultiplePrimaryKeys: metaData.hasMultiplePrimaryKeys,
          relationTableName: inverseEntityMetadata.tableName,
          manyToOneRelations: manyToOneRelations.length > 0 ? manyToOneRelations : null, // 用于前端两个下拉框级联
          options: [options],
          value: data?.[propertyName]
        };

        if (existOption) {
          Object.assign(existOption, option);
        } else {
          list.push(option);
        }
      }
    }

    // 多对多字段
    for (const col of metaData.manyToManyRelations) {
      const data2 = await this.repository.findOneBy(id);

      const repo = this.repository.manager.connection.getRepository(
        col.inverseEntityMetadata.tableName
      );

      const comment = col.inverseEntityMetadata.primaryColumns[0].comment;

      list.push({
        label: comment.length > 3 ? comment.replace('标识名', '') : comment,
        name: col.propertyName,
        key: col.propertyName,
        isNullable: true,
        type: 'tags',
        options: await repo.find(),
        value: data2[col.propertyName].map(
          (item) => item[col.inverseEntityMetadata.primaryColumns[0].propertyName]
        )
      });
    }

    for (const col of metaData.relations) {
      const { propertyName } = col;
      if (propertyName === 'files') {
        list.push({
          label: '文件',
          name: propertyName,
          key: propertyName,
          isPrimary: false,
          isNullable: true,
          value: [],
          type: 'file'
        });
      }
      if (propertyName === 'images') {
        list.push({
          label: '图片',
          name: propertyName,
          key: propertyName,
          isPrimary: false,
          isNullable: true,
          value: [],
          type: 'image'
        });
      }
    }

    return { list, tags: data?.tags, obj: obj };
  }

  async columns(opts?: any) {
    const metaData = this.repository.metadata;
    const columns = [...metaData.columns];

    const list = [];

    for (const col of columns) {
      const { propertyName, isPrimary, comment, relationMetadata, type, isNullable } = col;

      const obj: any = {
        title: comment,
        dataIndex: propertyName,
        key: propertyName,
        type: type,
        isNullable: isNullable
      };

      if (isPrimary) {
        // if (metaData.hasMultiplePrimaryKeys) {
        obj.pk = propertyName;
        // }
        // else {
        //   return;
        // }
      }

      if (comment?.indexOf('~') >= 0) {
        continue;
      }

      if (type === 'simple-json') {
        // const entity = propertyName.replace(/s$/, '');

        const targetEntity = this.repository.metadata.target['prototype'];
        const selectMetadata = getSelectMetadata(targetEntity, propertyName);

        if (selectMetadata) {
          const result = await this.list({ entity: selectMetadata.target });

          if (selectMetadata) {
            obj.relation = selectMetadata.target;
            obj.options = result?.list?.map?.(({ id, name, displayName, title }) => ({
              id,
              name,
              displayName,
              title
            }));
            obj.optionKey = selectMetadata.key;
            obj.optionName = selectMetadata.name;
          }
        }
      }

      if (relationMetadata) {
        relationMetadata.inverseEntityMetadata.columns.find((col) => {
          const { propertyName, type, comment, referencedColumn } = col;

          const key = `${relationMetadata.propertyName}.${propertyName}`;

          if (referencedColumn?.isPrimary) {
          } else if (opts?.[relationMetadata.propertyName]) {
            list.push({
              title: comment,
              dataIndex: [`${relationMetadata.propertyName}`, propertyName],
              key: `${relationMetadata.propertyName}.${propertyName}`,
              type
            });
          } else if (opts?.[key]) {
            list.push({
              title: comment,
              dataIndex: [`${relationMetadata.propertyName}`, propertyName],
              key: `${relationMetadata.propertyName}.${propertyName}`,
              type
            });
          } else if (propertyName === 'displayName') {
            const customColumn = metaData.findColumnWithDatabaseName(
              relationMetadata.joinColumns?.[0]?.givenDatabaseName
            );
            list.push({
              title: customColumn.comment
                ? customColumn.comment.replace('~', '')
                : relationMetadata.propertyName === 'parent'
                  ? '上级'
                  : comment,
              dataIndex: [`${relationMetadata.propertyName}`, `displayName`],
              key: `${relationMetadata.propertyName}DisplayName`,
              type
            });
          } else if (
            propertyName === 'name' &&
            !relationMetadata.inverseEntityMetadata.propertiesMap['displayName']
          ) {
            list.push({
              title: relationMetadata.propertyName === 'parent' ? '上级' : comment,
              dataIndex: [`${relationMetadata.propertyName}`, `name`],
              key: `${relationMetadata.propertyName}Name`,
              type
            });
          }
        });
        obj.hidden = true;
      }
      list.push(obj);
    }

    return list;
  }

  // 下拉搜索列表
  async search2({ searchField, optionKey, optionName, searchValue, filters, relation }) {
    let data = [];

    relation = relation || this.repository.metadata.name;

    const repo = this.repository.manager.connection.getRepository(relation);

    if (repo.metadata.propertiesMap['owner'] && !filters.owner) {
      filters.owner = 'built-in';
    }

    if (repo.metadata.propertiesMap[searchField]) {
      const primaryColName =
        repo.metadata.propertiesMap[optionKey] || repo.metadata.primaryColumns[0].propertyName;

      let labelName = repo.metadata.propertiesMap[optionName];

      if (!labelName) {
        labelName =
          repo.metadata.propertiesMap['displayName'] ||
          repo.metadata.propertiesMap['title'] ||
          repo.metadata.propertiesMap[optionName];
      }

      const result = await this.list(
        {
          // customSelection: [`p.${primaryColName} as id`, `p.${labelName} as name`],
          entity: relation,
          size: 100,
          page: 1,
          [searchField]: searchValue === '%' ? '.*' : searchValue,
          regexp: true,
          ...filters
        },
        { join: relation }
      );

      data = result.list;
    }

    return data;
  }

  // 下拉搜索列表
  async fullsearch({ searchField, optionKey, optionName, searchValue, filters, relation }) {
    let data = [];

    const repo = this.repository.manager.connection.getRepository(
      relation || this.repository.metadata.name
    );

    // 租户限制
    // if (repo.metadata.propertiesMap['owner'] && !filters.owner) {
    //   filters.owner = 'built-in';
    // }

    if (repo.metadata.propertiesMap[searchField]) {
      const searchContent = searchValue === '%' ? '.*' : searchValue;

      const search = {
        displayName: searchContent,
        title: searchContent,
        name: searchContent
      };

      if (optionName) {
        search[optionName] = searchContent;
      }

      const result = await this.list({
        entity: relation,
        size: 100,
        page: 1,
        ...filters,
        fullsearch: {
          displayName: searchContent,
          title: searchContent,
          name: searchContent
        }
      });

      data = result.list;
    }

    return data;
  }
}
