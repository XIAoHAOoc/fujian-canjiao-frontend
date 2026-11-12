// 最新的树形结构操作
import { IsNull, Like, Not, Repository } from 'typeorm';
import { CommonService } from '../common/common.service';
import { Tree } from './entities/Tree';
import { array2tree, treeEach } from 'src/utils/treeUtils';
import { HttpException, HttpStatus } from '@nestjs/common';

export class TreeService<A> extends CommonService<A> {
  protected declare readonly repository: Repository<any>;

  async save(dto: Tree | any, user?) {
    return this.repository.manager.transaction(async (transactionalEntityManager) => {
      const repo = transactionalEntityManager.getRepository(this.repository.metadata.target);
      return this.saveRoute(dto, user, repo);
    });
  }

  async saveMany(data: any[], user?, repo?) {
    return this.repository.manager.transaction(async (transactionalEntityManager) => {
      const repo = transactionalEntityManager.getRepository(this.repository.metadata.target);
      return this.saveRoutes(data, user, repo);
    });
  }

  async saveRoutes(data: any[], user?, repo?) {
    const list = [];

    const tree = array2tree(
      data.map((item: any) => ({
        ...item,
        id: item.name,
        parentId: item.parentName
      }))
    );

    treeEach(tree, ({ id, parentId, ...item }) => {
      list.push(item);
    });

    for (const item of list) {
      let newItem = item;
      if (!item.owner && user.owner) {
        newItem = {
          ...item,
          owner: `${user.owner}/${user.username}`,
          organization: user.owner
        };
      }

      await this.saveRoute(newItem, user, repo);
    }
  }

  async saveRoute(dto: Tree | any, user?, repo?: Repository<any>) {
    const { metadata } = repo;
    const { columns, relations } = metadata;

    const name = dto.name;
    const owner = dto.owner;
    const levels = dto.levels;

    const conditions: any = {};
    let parentNode;
    // 找出关联ID
    relations.forEach(({ joinColumns }) => {
      const joinPropertyName = joinColumns?.[0]?.propertyName;
      if (joinPropertyName) {
        conditions[joinPropertyName] = joinPropertyName;
      }
    });

    let entity: any;

    if (owner) {
      // 获取数据库记录
      if (levels) {
        entity = await repo.findOneBy({ owner, levels });
      } else if (name) {
        entity = await repo.findOneBy({ name, owner });
      }

      // 合并数据
      dto = { ...entity, ...dto };
    }

    if (!entity && user) {
      dto.createdBy = `${user.owner}/${user.username}`;
    }

    // 查出父节点
    if (dto.parentName) {
      parentNode = await repo.findOne({ where: { name: dto.parentName, owner } });
      conditions.parentName = dto.parentName;
    }

    // const list = await repo.find({ where: conditions });

    // if (!dto.seq) {
    //   dto.seq = list.length;
    // }

    if (parentNode) {
      dto.levels = (parentNode.levels ? parentNode.levels + '.' : '') + dto.name;
    } else if (!dto.parentName) {
      dto.levels = dto.name;
    }

    // repo.find({ where: {} });
    // 修改子节点的层级字符串和父节点id
    if (entity?.levels && dto?.levels && entity?.name != dto?.name) {
      // 查出所有子节点
      let children = await repo.find({
        where: {
          levels: Like(entity.levels + '%'),
          owner: dto.owner,
          name: Not(entity.name)
        },
        order: { levels: 1 }
      });

      children = children.map((item: any) => {
        return {
          ...item,
          levels: item.levels.replace(entity.levels, dto.levels),
          parentName: item.parentName === entity.name ? name : item.parentName
        };
      });

      await repo.upsert(children, ['owner', 'name']);
    }

    Object.keys(dto).forEach((key) => {
      if (!metadata.findColumnWithPropertyName(key)) {
        delete dto[key];
      }
    });

    // if (entity.id) {
    //   dto.id = entity.id;
    // }

    await repo.save(repo.create(dto), {});

    return dto;
  }

  // 删除
  async remove(id: string, repo?: Repository<any>) {
    return await repo.delete(id);
  }

  async removeMany(list: Tree[]) {
    const { manager, metadata } = this.repository;
    console.log(`recordsrecordsrecordsrecordsrecords`, list);

    return manager.transaction(async (transactionalEntityManager) => {
      const repo = transactionalEntityManager.getRepository(metadata.target);
      for (const item of <any>list) {
        if (item.application != 'app-built-in') {
          if (item.levels?.length > 0) {
            await repo.delete({ levels: item.levels, owner: item.owner || IsNull() });
            await repo.delete({
              levels: Like(item.levels + '%'),
              owner: item.owner || IsNull()
            });
          } else {
            await repo.delete({ name: item.name, owner: item.owner || IsNull() });
          }
        } else {
          // 前端工作台路由节点只允许一个个删，并且只能是没有后代的子节点
          const records = await repo.findBy({
            levels: Like(item.levels + '%'),
            owner: item.owner
          });

          if (records?.length === 1) {
            await repo.delete({
              levels: item.levels,
              owner: item.owner
            });
          } else {
            throw new HttpException(`内置路由禁止批量删除`, HttpStatus.INTERNAL_SERVER_ERROR);
          }
        }
      }
    });
  }

  async parents({ searchField, optionKey, optionName = 'name', searchValue, filters, relation }) {
    const data = await this.search2({
      searchField,
      optionKey,
      optionName,
      searchValue,
      filters,
      relation
    });
    // ${obj['levels'] || obj['name']}
    // data.filter((item: any) => item.levels.indexOf(obj['levels'] || obj['name']) < 0);
  }

  async swap(item1: any, item2: any) {
    if (item1.parentName === item2.parentName) {
      await this.repository.metadata.connection.transaction(async (transactionalEntityManager) => {
        const repo = transactionalEntityManager.getRepository(this.repository.metadata.target);
        item1 = await repo.findOne(item1.id);
        item2 = await repo.findOne(item2.id);

        const id1 = item1.id;
        const id2 = item2.id;

        await repo.delete([id1, id2]);

        item1.id = id2;
        item2.id = id1;

        await repo.save([item1, item2]);
      });
    }
  }
}
