import {
  Repository,
  Like,
  TreeRepository,
  Not,
  In,
  IsNull,
  getTreeRepository,
  FindManyOptions
} from 'typeorm';
import dayjs from 'dayjs';
import * as XLSX from 'xlsx';
import * as Excel from 'exceljs';
import { writeFile } from 'fs';
import * as _ from 'lodash';
import { parseDateExcel } from '../../utils/ExcelDeal';
import { ConfigService } from '@nestjs/config';
import { getSelectMetadata } from 'src/decorator/ArrayColumn';
import { CACHE_MANAGER, HttpException, HttpStatus, Inject } from '@nestjs/common';
import { Cache } from 'cache-manager';
import { customNanoid } from 'src/utils/nanoidUtil';
import { pick } from 'lodash';

export class BaseService<T> {
  protected repository!: TreeRepository<any> | Repository<any>;

  constructor(
    protected configService?: ConfigService,
    @Inject(CACHE_MANAGER) private cacheManager?: Cache
  ) {
    this.configService = new ConfigService();
  }

  async all() {
    const qb = this.repository.createQueryBuilder('q');
    const data = await qb.getMany();
    return data;
  }

  async count() {
    const metaData = this.repository.metadata;
    const columns = metaData.columns;
    const qb = this.repository.createQueryBuilder('q');
    columns.forEach(({ propertyName, relationMetadata }) => {
      if (relationMetadata) {
        qb.leftJoin(`q.${relationMetadata.propertyName}`, relationMetadata.propertyName);
      }
    });
    const total = await qb.getCount();
    return total;
  }

  async distinctCount(colName) {
    const metaData = this.repository.metadata;
    const columns = metaData.columns;
    const qb = this.repository.createQueryBuilder('q');
    columns.forEach(({ propertyName, relationMetadata }) => {
      if (relationMetadata) {
        qb.leftJoin(`q.${relationMetadata.propertyName}`, relationMetadata.propertyName);
      }
    });
    const { resultCount } = await qb
      .select(`count(DISTINCT ${colName || 'name'})`, 'resultCount')
      .getRawOne();
    return Number(resultCount);
  }

  async trees(entity: any) {
    const repository = getTreeRepository(entity);

    const trees = await repository.findTrees();
    return { results: trees, total: trees.length };
  }

  async findOne(id): Promise<Awaited<T>> {
    return this.repository.findOne({ where: { id } });
  }

  async one(id) {
    // let data = await this.repository.findOne(id, { relations: ['compositions'] });

    const metaData = this.repository.metadata;

    const qb = this.repository.createQueryBuilder('qb').where('qb.id = :id', { id: id });

    // 带出关系对象;
    // metaData.relations.forEach((aaaaa, i) => {
    //   qb.leftJoinAndSelect(`qb.${aaaaa.propertyName}`, aaaaa.inverseEntityMetadata.targetName);
    //   aaaaa.inverseEntityMetadata.relations.forEach((bbbbb, j) => {
    //     qb.leftJoinAndSelect(
    //       `${aaaaa.inverseEntityMetadata.targetName}.${bbbbb.propertyName}`,
    //       `tablex${i}${j}`
    //     );
    //   });
    // });

    const data = await qb.getOne();

    return data;
  }

  async findBy(params, options: FindManyOptions<any> = {}) {
    const data = this.repository.find({ where: params, ...options });
    return data;
  }

  async findOneBy(where: any) {
    // 多对一保存防止报错
    this.repository.metadata.manyToOneRelations.forEach(({ propertyName }) => {
      if (where?.[propertyName]) {
        delete where[propertyName];
      }
    });

    // 防止传数组查数组属性，会报错QueryFailedError: Operand should contain 1 column(s)
    this.repository.metadata.columns.forEach(({ propertyName, isArray }) => {
      if (isArray) {
        delete where[propertyName];
      }
    });

    return this.repository.findOne({ where });
  }

  async deleteRelation({ id, relation }) {
    const data = await this.repository.findOne({
      where: { id },
      relations: [relation.propertyName]
    });

    if (data[relation.propertyName]) {
      data[relation.propertyName] = data[relation.propertyName].filter((item) => {
        relation.value !== item.id;
      });
      await this.repository.save(data);
    }

    return data;
  }

  async addRelationValue({ id, relation, field, value }) {
    const data = await this.repository.findOne({
      where: { id },
      relations: [field]
    });

    const obj = await this.repository.manager.connection.getRepository(relation).findOne(value);

    if (data[field] && obj) {
      data[field] = [...data[field], obj];
      await this.repository.save(data);
    }

    return await this.repository.findOne({
      where: { id },
      relations: [field]
    });
  }

  async save(entity: any[any]);

  async save(entity: any) {
    // 多对一保存防止报错
    this.repository.metadata.manyToOneRelations.forEach(({ propertyName }) => {
      if (entity) {
        delete entity[propertyName];
      }
    });

    const data: any = await this.repository.save(this.repository.create(entity));

    return data;
  }

  async update(findOptions: any, entity: any) {
    const { manager, metadata } = this.repository;

    return manager.transaction(async (transactionalEntityManager) => {
      const repo = transactionalEntityManager.getRepository(metadata.target);

      const entities = await repo.findBy(findOptions);

      if (entities.length > 1) {
        throw new HttpException(`修改错误`, HttpStatus.INTERNAL_SERVER_ERROR);
      }

      // await repo.delete(findOptions);

      // 多对一保存防止报错
      this.repository.metadata.manyToOneRelations.forEach(({ propertyName }) => {
        if (entity) {
          delete entity[propertyName];
        }
      });

      return repo.update(findOptions, pick(entity, Object.values(metadata.propertiesMap)));
    });
  }

  // 删除
  async remove(id: string): Promise<any> {
    await this.repository.delete(id.split(','));

    return;
  }

  async removeBy(params) {
    if (this.repository['findTrees']) {
      const data = await this.repository.find({
        where: params,
        order: {
          path: 'DESC'
        }
      });

      if (data?.length > 0) {
        return this.removeMany(data);
      }
    } else {
      if (Object.keys(params).length > 0) {
        await this.repository.delete(params);
      }
    }

    return;
  }

  async softDelete(params) {
    if (Object.keys(params).length > 0) {
      await this.repository.softDelete(params);
    }
  }

  async removeByPrimaryKeys(params) {
    const { metadata } = this.repository;
    const primaryCols = metadata.primaryColumns.map(({ propertyName }) => propertyName);
    const where = _.pick(params, primaryCols);

    if (this.repository['findTrees']) {
      const data = await this.repository.find({
        where: where,
        order: {
          path: 'DESC'
        }
      });

      if (data?.length > 0) {
        return this.removeMany(data);
      }
    } else {
      if (Object.keys(where).length > 0) {
        await this.repository.delete(where);
      }
    }

    return;
  }

  async removeMany(ids: any[]): Promise<any> {
    const { metadata } = this.repository;
    const primaryCols = metadata.primaryColumns.map(({ propertyName }) => propertyName);

    ids = ids.map((row) => _.pick(row, primaryCols));

    if (this.repository['findTrees']) {
      try {
        if (ids) {
          const queryRunner = this.repository.manager.connection.createQueryRunner();
          const tableName = this.repository.metadata.tableName;

          try {
            await queryRunner.connect();
            await queryRunner.startTransaction();

            const { manager } = queryRunner;

            let nodeIds = ids.filter(({ id }) => id).map(({ id }) => id);

            if (ids.length === 1) {
              const id = nodeIds[0];
              const descendants: any[] = await manager
                .createQueryBuilder()
                .from(`${tableName}_closure`, 'closure')
                .where('id_ancestor IN (:...ids) AND id_descendant <> :id', {
                  id,
                  ids: nodeIds
                })
                .execute();
              nodeIds = [id, ...descendants.map(({ id_descendant }) => id_descendant)];
            }

            // 删除闭合表数据
            await manager
              .createQueryBuilder()
              .delete()
              .from(`${tableName}_closure`)
              .where('id_descendant IN (:...ids)', { ids: nodeIds })
              .execute();

            // 删除相关外键
            await manager
              .createQueryBuilder()
              .update(tableName, { ['parentId']: null })
              .where(`parentId IN (:...ids)`, { ids: nodeIds })
              .execute();

            // 删除
            await manager
              .createQueryBuilder()
              .delete()
              .from(tableName)
              .where('id IN (:...ids)', { ids: nodeIds })
              .execute();

            await queryRunner.commitTransaction();
          } catch (e) {
            console.log(e);
            await queryRunner.rollbackTransaction();
            throw e;
          }
        }

        return { success: '删除成功' };
      } catch (error) {
        console.error(error);

        // 唯一冲突
        if (error.code === 'ER_DUP_ENTRY') {
          return { error: '相同的化学品已存在', msg: error.sqlMessage };
        }
      }
    } else {
      const nodeIds = ids.filter(({ id }) => id).map(({ id }) => id);

      await this.repository.delete(ids);
    }

    return;
  }

  async removeRows(rows) {
    await this.repository.delete(rows);

    return;
  }

  model(req: any, entity: any) {
    const metaData = this.repository.metadata;
    const columns = metaData.columns;

    const json = {};
    columns.forEach(({ propertyName, isNullable, comment }) => {
      json[propertyName] = {
        name: comment,
        column: {},
        ruleValidate: [
          {
            required: !isNullable,
            message: comment
          }
        ]
      };
    });
    return json;
  }

  relations(params) {
    const metaData = this.repository.metadata;
    const list = [];

    // 数组类的
    for (const col of metaData.columns) {
      if (col.type === 'json') {
        const selectMetadata = getSelectMetadata(
          this.repository.metadata.target['prototype'],
          col.propertyName
        );
      }
    }

    for (const col of metaData.oneToManyRelations) {
      if (!col.isTreeChildren) {
        // console.log(col.inverseRelation.joinColumns);
        if (col.inverseRelation.joinColumns[0].comment) {
          const inverseCol = col.inverseEntityMetadata.relationsWithJoinColumns.find(
            (c) => c.inverseSidePropertyPath !== col.propertyName
          );
          const anotherCol = col.inverseEntityMetadata.relationsWithJoinColumns.find(
            (c) => c.inverseSidePropertyPath == col.propertyName
          );

          // console.log(col.inverseEntityMetadata.);
          list.push({
            name: col.propertyName,
            url: col.inverseEntityMetadata.tableName.replace(/_/g, '/') + 's',
            label: inverseCol.joinColumns[0].comment,
            propertyName: inverseCol.joinColumns[0].propertyName,
            join: inverseCol.inverseEntityMetadata.tableName,
            table: col.inverseEntityMetadata.name,
            anotherPropertyName: anotherCol.joinColumns[0].propertyName,
            anotherTable: anotherCol.inverseEntityMetadata.tablePath
          });
        }
      }
    }

    return list;
  }

  async importExcelToJson(file: any) {
    const wb = XLSX.read(file.buffer);

    const wsname = wb.SheetNames[0];
    const ws = wb.Sheets[wsname];

    const metaData = this.repository.metadata;

    const header = {};

    const cols = {};

    const relations = [];
    const booleanCols = [];
    const connection = this.repository.manager.connection;

    const conflict_target: Set<string> = new Set();
    let overwrite: Set<string> = new Set();

    metaData.columns.forEach(
      (
        { propertyName, comment, relationMetadata, isPrimary, isNullable, databaseName, type },
        i
      ) => {
        if (isPrimary) {
          conflict_target.add(databaseName);
        }
        // else {
        //     overwrite.push(databaseName);
        // }

        if (!relationMetadata) {
          header[comment] = propertyName;
          cols[propertyName] = databaseName;

          if (type === 'boolean') {
            booleanCols.push(propertyName);
          }
        } else {
          header[comment] = relationMetadata.propertyName;
          cols[propertyName] = databaseName;

          cols[relationMetadata.propertyName] = databaseName;
          // console.dir(relationMetadata.inverseEntityMetadata.tableName);

          const relationRepo = connection.getRepository(
            relationMetadata.inverseEntityMetadata.tableName
          );

          // console.log(comment, relationRepo.metadata.propertiesMap);
          const relationId = relationMetadata.joinColumns[0].propertyName;

          relations.push({
            comment,
            propertyName: relationMetadata.propertyName,
            relationMetadata,
            relationId,
            repository: relationRepo,
            isNullable
          });
        }
      }
    );

    const columnCount = XLSX.utils.decode_range(ws['!ref']).e.c + 1;

    // 将中文列名换成属性名
    for (let i = 0; i < columnCount; ++i) {
      const cell = ws[`${XLSX.utils.encode_col(i)}1`];
      cell.v = header[cell.v];
      cell.h = header[cell.h];
      cell.w = header[cell.w];
    }

    let rows = XLSX.utils.sheet_to_json(ws, {
      blankrows: false,
      defval: null,
      raw: true
    });

    const newRows = [];

    rows.forEach((row: any) => {
      metaData.columns.forEach(({ propertyName, comment }) => {
        if (comment?.indexOf?.('时间') >= 0 || comment?.indexOf?.('日期') >= 0) {
          if (row[propertyName] && row[propertyName] > 0) {
            if ((row[propertyName] + '').indexOf('.') >= 0) {
              row[propertyName] = dayjs(parseDateExcel(row[propertyName])).format(
                'YYYY年MM月DD日 HH:mm:ss'
              );
            } else {
              row[propertyName] = dayjs(parseDateExcel(row[propertyName])).format(
                'YYYY年MM月DD日'
              );
            }
          }
        }
      });

      newRows.push(row);
    });

    rows = newRows;

    if (rows && rows.length > 0) {
      overwrite = new Set(Object.keys(rows[0]).map((k) => cols[k]));
    }

    const finds = [];

    for (let i = 0; i < rows.length; i++) {
      const row: any = rows[i];

      const promises = [];
      if ('id' in row && !row.id) {
        delete row.id;
      }

      for (const { propertyName, repository } of relations) {
        if (row[propertyName]) {
          const qb = repository.createQueryBuilder('pxp').where(`pxp.name='${row[propertyName]}'`);

          repository.metadata.columns.forEach((col) => {
            const { relationMetadata } = col;
            if (relationMetadata && row[relationMetadata.propertyName]) {
              qb.leftJoin(
                `pxp.${relationMetadata.inverseEntityMetadata.tableName}`,
                'xxx'
              ).andWhere('xxx.name = :name', {
                name: row[relationMetadata.propertyName]
              });
            }
          });

          promises.push(qb.select(['pxp.id']).getMany());
        } else {
          promises.push([]);
        }
      }
      finds.push(Promise.all(promises));
    }

    const rowRelationsResultList = await Promise.all(finds);
    const errors = [];

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];

      booleanCols.forEach((propName) => {
        if (!row[propName]) {
          row[propName] = false;
        } else if (row[propName] === '是') {
          row[propName] = true;
        }
      });

      // 检察有没有关系数据
      for (let j = 0; j < relations.length; j++) {
        const { propertyName, comment, isNullable, relationId } = relations[j];
        const list = rowRelationsResultList[i][j]; // 查询结果集

        if (list && list.length === 1) {
          row[relationId] = list[0].id;
        } else if (list && list.length > 1) {
          row[relationId] = null;
          errors.push(
            `第${i + 2}行(${Object.values(row).join(',')}):找到重复的${comment}“${
              row[propertyName]
            }”`
          );
        } else {
          if (!isNullable) {
            errors.push(
              `第${i + 2}行(${Object.values(row).join(',')}):找不到${comment}“${row[propertyName]}”`
            );
          }
        }

        delete row[propertyName];
      }

      metaData.columns.forEach(({ propertyName, isNullable, comment, isGenerated }) => {
        if (row[propertyName] == null && !isNullable && !isGenerated) {
          errors.push(`第${i + 2}行(${Object.values(row).join(',')}):${comment}不能为空`);
        }
      });
    }

    if (errors.length > 0) {
      writeFile('errors.log', errors.join('\r\n'), () => null);
      throw new Error(errors[0]);
    }

    metaData.indices.forEach((indice) => {
      indice.columns.forEach((col) => {
        conflict_target.add(col.databaseName);
      });
    });

    const conflictList: Set<string[]> = new Set();
    const uniqueList: Set<any> = new Set();

    metaData.uniques.forEach(({ columns }) => {
      conflictList.add(columns.map(({ databaseName }) => databaseName));
      uniqueList.add(columns.map(({ propertyName }) => propertyName));
    });
    metaData.indices.forEach(({ columns }) => {
      conflictList.add(columns.map(({ databaseName }) => databaseName));
      uniqueList.add(columns.map(({ propertyName }) => propertyName));
    });

    if (rows[0] && rows[0]['id']) {
      conflictList.clear();
      conflictList.add(['id']);

      uniqueList.clear();
      uniqueList.add(['id']);
    }
    if (conflictList.size === 0) {
      conflictList.add([]);
      uniqueList.add([]);
    }

    let values = [];

    for (const uniques of uniqueList) {
      if (uniques.length > 0) {
        values = _.uniqWith(rows, (arrVal, othVal) => {
          return uniques.reduce((a, b) => {
            if (!(arrVal[b] ?? othVal[b])) {
              return false;
            }
            return a && arrVal[b] == othVal[b];
          }, true);
        });
      } else {
        values = _.cloneDeep(rows);
      }
    }

    return { values, conflictList, uniqueList, overwrite };
  }

  async import(file: any) {
    const metaData = this.repository.metadata;

    const connection = this.repository.manager.connection;
    const { conflictList, values, overwrite } = await this.importExcelToJson(file);

    const conflictError = [];
    // 唯一键值
    for (const conflict_target of conflictList) {
      const ov =
        Array.from(overwrite).filter((item) => item && conflict_target.indexOf(item) < 0) || [];

      const qb = connection.createQueryBuilder().insert().into(metaData.name).values(values); // 不深拷贝ID会在上次插入将值改变

      if (ov.length === 0) {
        qb.orIgnore();
      } else {
        qb.orUpdate({
          conflict_target,
          overwrite: ov
        });
      }

      await qb.execute().catch((e) => {
        // console.log(e);
        writeFile('errors.log', JSON.stringify(e), () => null);
        conflictError.push(e);
      });
    }

    if (conflictError.length == conflictList.size) {
      // if (conflictList.size === 1) {
      // }
      throw new Error(conflictError.map((item) => item.message).join('\n'));
    }
  }

  exportTemplate() {
    const metaData = this.repository.metadata;

    const columns = metaData.columns;

    const header = columns
      .filter(({ propertyName }) => propertyName != 'id')
      .map(({ comment }) => comment);

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet([], { header });

    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');

    return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  }

  async exportList(params) {
    const qb = this.repository.createQueryBuilder('p');

    const metaData = this.repository.metadata;

    const selection = [];

    const sheetColumns = [];

    metaData.columns.forEach(({ propertyName, comment, relationMetadata, databaseName, type }) => {
      let key; 
      if (!relationMetadata) {
        key = databaseName;
        selection.push(`p.${propertyName} as ${databaseName}`);
      } else {
        const name =
          relationMetadata.inverseEntityMetadata.propertiesMap.displayName ||
          relationMetadata.inverseEntityMetadata.propertiesMap.nickname ||
          relationMetadata.inverseEntityMetadata.propertiesMap.title ||
          relationMetadata.inverseEntityMetadata.propertiesMap.name;

        key =
          relationMetadata.propertyName +
          '_' +
          relationMetadata.inverseEntityMetadata.findColumnWithPropertyName(name).databaseName;

        selection.push(`${relationMetadata.propertyName}.${name} as ${key}`);

        qb.leftJoinAndMapOne(
          `p.${relationMetadata.propertyName}`,
          relationMetadata.inverseEntityMetadata.tableName,
          relationMetadata.propertyName,

          relationMetadata.joinColumns
            .map(({ propertyName, referencedColumn, propertyAliasName }) => {
              let path = [relationMetadata.propertyName];

              // if (relationMetadata.propertyName != referencedColumn.entityMetadata.tableName) {
              //   path.push(referencedColumn.entityMetadata.tableName);
              // }
              if (referencedColumn.propertyName) {
                path.push(referencedColumn.propertyName);
              }

              return `${path.join('.')} = p.${propertyName}`;
            })
            .join(' AND ')
        );
      }
      if (type === 'date' || type === 'datetime') {
        sheetColumns.push({ header: comment, key, style: { numFmt: 'd/m/yyyy h:mm:ss' } });
      } else {
        sheetColumns.push({ header: comment, key });
      }
    });

    qb.select(selection);

    Object.entries(params).forEach(([key, value]) => {
      if (metaData.findColumnWithPropertyName(key)) {
        qb.andWhere(`p.${key} REGEXP '${value}'`);
      }
      if (key?.indexOf?.('.') > 0) {
        qb.andWhere(`${key} REGEXP '${value}'`);
      }
    });

    const { sort, order } = params;
    if (sort && order) {
      qb.orderBy(sort?.indexOf?.('.') > 0 ? sort : 'p.' + sort, order);
    }

    const list = await qb.getRawMany();
    const workbook = new Excel.Workbook();
    const sheet = workbook.addWorksheet('Sheet1');
    sheet.columns = sheetColumns;
    sheet.addRows(list);

    return workbook.xlsx.writeBuffer();
  }

  async search(name, relation, query) {
    let data = [];

    if (relation) {
      // console.log(relation, 'pppppp', query);
      const qb = this.repository.manager.connection
        .createQueryBuilder()
        .from(relation, 'pppppp')
        .select(['pppppp.id', 'pppppp.name'])
        .where(`pppppp.name like '%${name}%'`);
      if (query) {
        // console.log(query);
        Object.entries(query).forEach(([k, v]) => {
          if (typeof v === 'string' || typeof v === 'number') {
            qb.andWhere(`pppppp.${k} = '${v}'`);
          }
        });
      }

      data = await qb.limit(100).getMany();
    } else {
      data = await this.repository
        .createQueryBuilder('p')
        .select(['p.id', 'p.name'])
        .where(`p.name like '%${name}%'`)
        .limit(100)
        .getMany();
    }

    return data;
  }

  async puthToArray(
    { column, id, name, owner, transferName = 'name', transferColumn, transferTable },
    values: any[]
  ) {
    let entity;
    if (id) {
      entity = await this.repository.findOneBy({ id });
    } else if (name) {
      entity = await this.repository.findOneBy({ name });
    } else if (owner) {
      entity = await this.repository.findOneBy({ name, owner });
    }

    const arr = new Set([...(entity[column] || []), ...(values || [])]);

    entity[column] = Array.from(arr);

    const transfertRepository = this.repository.manager.getRepository(transferTable);

    const list = await transfertRepository.findBy(
      values.map((item: string) => {
        const strs = item.split('/');
        const [owner, name] = strs;
        if (strs.length === 1) {
          return {
            [transferName]: owner
          };
        } else {
          return {
            owner: owner,
            [transferName]: name
          };
        }
      })
    );

    const list2 = list.map((item) => {
      return {
        ...item,
        [transferColumn]: Array.from(
          new Set([...(Array.isArray(item[transferColumn]) ? item[transferColumn] : []), name])
        )
      };
    });

    await transfertRepository.save(list2);

    return await this.save(entity);
  }

  async removeToArray(
    { column, id, name, owner, transferColumn, transferTable, transferName },
    values
  ) {
    let entity;
    if (id) {
      entity = await this.repository.findOneBy({ id });
    } else if (name) {
      entity = await this.repository.findOneBy({ name });
    } else if (owner) {
      entity = await this.repository.findOneBy({ name, owner });
    }

    const arr = new Set(entity[column]);
    values.forEach((v) => {
      arr.delete(v);
    });

    entity[column] = Array.from(arr);

    const transfertRepository = this.repository.manager.getRepository(transferTable);
    const list = await transfertRepository.findBy(
      values.map((item: string) => {
        const strs = item.split('/');
        const [owner, name] = strs;
        if (strs.length === 1) {
          return {
            [transferName]: owner
          };
        } else {
          return {
            owner: owner,
            [transferName]: name
          };
        }
      })
    );

    const list2 = list.map((item) => {
      const lklsadkasd = new Set(Array.isArray(item[transferColumn]) ? item[transferColumn] : []);
      lklsadkasd.delete(name);
      return {
        ...item,
        [transferColumn]: Array.from(lklsadkasd)
      };
    });
    await transfertRepository.save(list2);

    return await this.save(entity);
  }
}
