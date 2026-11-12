import { Injectable, Inject } from '@nestjs/common';
import { Repository, getConnection, getManager, DataSource } from 'typeorm';
import { Place } from '../../entities/Place';
import { PlaceCollection } from '../../entities/PlaceCollection';
import { PlaceDirectory } from '../../entities/PlaceDirectory';
import { PlaceKind } from '../../entities/PlaceKind';
import { listToTree, treeMap, addUpdateKey } from '../../utils/treeUtils';
import * as wkt2geojson from '../../utils/wkt2geojson';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import * as wkt from 'wkt';
import { CommonService } from '../common/common.service';

@Injectable()
export class PlaceService extends CommonService<Place> {
  @InjectRepository(PlaceCollection)
  private readonly placeCollectionRepository: Repository<PlaceCollection>;

  @InjectRepository(Place)
  declare repository: Repository<Place>;

  @InjectRepository(Place)
  private readonly placeRepository: Repository<Place>;

  @InjectRepository(PlaceDirectory)
  private readonly placeDirectoryRepository: Repository<PlaceDirectory>;

  @InjectRepository(PlaceKind)
  private readonly placeKindRepository: Repository<PlaceKind>;

  @InjectDataSource()
  private dataSource: DataSource;

  //查看坐标集合列表数据
  async collections() {
    return await this.placeCollectionRepository
      .createQueryBuilder('p')
      .where('p.park_id in (:...parkList)', { parkList: ['123'] })
      .getMany();
  }

  //查看坐标类型集合
  async kinds() {
    return await this.placeKindRepository.find();
  }

  //查看坐标集合内坐标数据
  async rawlayers(params) {
    const { collectionId } = params;
    let data = await this.placeDirectoryRepository
      .createQueryBuilder('p')
      .leftJoinAndSelect('p.place', 'f', `p.placeId = f.id`)
      .select(['p', 'f.geom'])
      .where(`p.collectionId = :collectionId`, { collectionId })
      .getMany();
    data.sort((a, b) => {
      let aKeyList = a.key.split('-');
      let bKeyList = b.key.split('-');
      if (aKeyList.length > bKeyList.length) {
        return 1;
      } else if (aKeyList.length < bKeyList.length) {
        return -1;
      } else {
        return parseInt(aKeyList[aKeyList.length - 1]) - parseInt(bKeyList[bKeyList.length - 1]);
      }
    });
    let list = listToTree(
      data.map(({ id, type, parentId, name, key, collectionId, place }) => {
        return {
          id,
          parentId,
          name,
          key,
          collectionId,
          type,
          geoJSON: place && {
            geometry: wkt.parse(place.geom),
            type: 'Feature',
            properties: { name }
          }
        };
      })
    );
    return addUpdateKey(list);
  }

  //保存所有坐标数据
  async save(params) {
    let { name, fileName, parkId, createMode, data, collectionId } = params;
    if (data) {
      data = addUpdateKey(data);
      let { flatTree } = treeMap(data, (item) => ({ ...item, children: null }));

      const queryRunner = this.placeRepository.metadata.connection.createQueryRunner();
      await queryRunner.connect();
      await queryRunner.startTransaction();
      try {
        let collectionRepo = queryRunner.manager.getRepository(PlaceCollection);
        let directoryRepo = queryRunner.manager.getTreeRepository(PlaceDirectory);
        let placeRepo = queryRunner.manager.getRepository(Place);
        if (Array.isArray(flatTree)) {
          let collection: any;
          if (collectionId) {
            collection = await collectionRepo.save({
              id: collectionId,
              name,
              fileName,
              parkId,
              createMode
            });
          } else {
            collection = await collectionRepo.save({
              name,
              fileName,
              parkId,
              createMode
            });
          }
          let values = flatTree.map((item) => {
            let geom = item?.geom || item?.geoJSON?.geometry;
            let coordinates = [];
            if (geom) {
              coordinates = wkt2geojson.correctCoordinate(geom.coordinates);
              geom = wkt2geojson.stringify({ type: geom.type, coordinates: coordinates });
            }
            return {
              id: item.id,
              name: item.name || '系统添加名',
              key: item.key,
              type: item.type,
              geom: geom,
              parent: item.parent,
              placeId: item?.geoJSON?.geometry && item.id,
              collectionId: collection.id
            };
          });
          await placeRepo.save(values.filter((item) => item.geom));
          await directoryRepo.save(values);
          await queryRunner.commitTransaction();
          return collection;
        }
      } catch (e) {
        await queryRunner.rollbackTransaction();
        throw {
          message: e
        };
      } finally {
        await queryRunner.release();
      }
    } else {
      return;
    }
  }

  //修改坐标集合标题
  async updateCollectionTitle(params) {
    let { name, collectionId } = params;
    await this.placeRepository.metadata.connection.getRepository(PlaceCollection).save({
      id: collectionId,
      name
    });
  }

  //绑定类型
  async bindKind(params) {
    let { geoList, type } = params;
    let kind = await this.placeKindRepository.findOneBy({ key: type });
    geoList.forEach((item) => {
      item.kind = kind.id;
    });
    await this.placeRepository.save(geoList);
    if (kind.relationTable) {
      let relationColumns = await this.dataSource.getRepository(kind.relationTable).metadata.columns;
      let conditions = '';
      //将关联表的所有字段查出有关于name都当做查询条件
      relationColumns.forEach((item) => {
        if (item.databaseName.indexOf('name') > -1) {
          if (conditions) {
            conditions += ' or relation.' + item.propertyName + ' = p.name';
          } else {
            conditions += 'relation.' + item.propertyName + ' = p.name';
          }
        }
      });
      let placeList = await this.placeRepository
        .createQueryBuilder('p')
        .leftJoinAndMapOne('p.relation', kind.relationTable, 'relation', conditions)
        .where('p.kind = :kindId', { kindId: kind.id })
        .andWhere('p.collectionId = :collectionId', { collectionId: geoList[0].collectionId })
        .getMany();
      let newList = placeList.map((item) => {
        return { ...item, relationId: item['relation']?.id, relation: null };
      });
      await this.placeRepository.save(newList);
    }
  }

  //删除集合
  async deleteCollection(params) {
    let { collectionId } = params;
    const queryRunner = this.placeRepository.metadata.connection.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      await queryRunner.query('SET FOREIGN_KEY_CHECKS = 0;');
      await queryRunner.query(
        `delete from place_directory_closure where id_descendant in (SELECT id FROM place_directory where collection_id = "${collectionId}")`
      );
      await queryRunner.query(`delete from place where collection_id = "${collectionId}"`);
      await queryRunner.query(
        `delete from place_directory where collection_id = "${collectionId}"`
      );
      await queryRunner.query(`delete from place_collection where id = "${collectionId}"`);
      await queryRunner.commitTransaction();
    } catch (e) {
      await queryRunner.rollbackTransaction();
      throw {
        message: e
      };
    } finally {
      await queryRunner.release();
    }
  }

  //删除单个或多个数据，包括后代及关联表都要删除
  async deleteManyCollection(params) {
    let ids: any = [];
    params?.geoList.forEach((p) => ids.push(p.id));

    const queryRunner = this.placeRepository.metadata.connection.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      // 删除place_directory，place和闭合表
      if (ids?.length) {
        ids = "'" + ids.join("','") + "'";
        await queryRunner.query('SET FOREIGN_KEY_CHECKS = 0;');
        // 删除闭合表
        await queryRunner.query(
          `delete from place_directory_closure where id_descendant in (${ids})`
        );
        // 删除place
        await queryRunner.query(
          `delete from place where id in (select place_id from place_directory where id in (${ids}))`
        );
        // 删除place_directory
        await queryRunner.query(`delete from place_directory where id in (${ids})`);
      }

      await queryRunner.commitTransaction();
    } catch (e) {
      await queryRunner.rollbackTransaction();
      throw {
        message: e
      };
    } finally {
      await queryRunner.release();
    }
  }

  async list(
    params: any,
    options?: { exclude?: string[]; join?: any; where?: string },
    user?: any
  ) {
    let result = await super.list(params, options, user);
    return {
      ...result,
      list: result.list.map((one) => {
        return {
          geoJSON: {
            geometry: wkt.parse(one.geom),
            type: 'Feature',
            properties: { name: one.name }
          }
        };
      })
    };
  }
}
