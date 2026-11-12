// 最新的树形结构操作
import {
  Body,
  Delete,
  Get,
  HttpException,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  Res
} from '@nestjs/common';
import { Request, Response } from 'express';

import { CommonController } from '../common/common.controller';
import { ApiOperation } from '@nestjs/swagger';
import { TreeService } from './tree.service';
import { listToTree4, array2tree, treeEach } from 'src/utils/treeUtils';

export class TreeController<T extends TreeService<any>> extends CommonController<TreeService<any>> {
  constructor(protected readonly service: T) {
    super(service);
  }

  @ApiOperation({ summary: '保存数据' })
  @Post()
  async save(@Req() req?: Request) {
    const { username, owner } = <any>req.user || {};

    let data;

    console.log(`=-=-=-==-=-=`, req.body);

    if (Array.isArray(req.body)) {
      data = await this.service.saveMany(req.body);
    } else {
      req.body.organization = owner;
      req.body.username = username;
      data = await this.service.save(req.body);
    }

    return {
      statusCode: 200,
      message: '成功',
      data
    };
  }

  @ApiOperation({ summary: '删除数据' })
  @Delete(':id')
  async remove(@Param('id') id: string) {
    await this.service.remove(id);
    return {
      statusCode: 200,
      message: '成功'
    };
  }

  @ApiOperation({ summary: '删除多条数据' })
  @Delete()
  async removeMany(@Body() body) {
    // try {
    await this.service.removeMany(body?.rows || body);
    return {
      statusCode: 200,
      message: '成功'
    };
    // } catch (error) {
    //   throw new HttpException(error.message, HttpStatus.INTERNAL_SERVER_ERROR);
    // }
  }

  @ApiOperation({ summary: '菜单项交换顺序' })
  @Post('swap')
  async swap(@Body() body: any) {
    const [item1, item2] = body;

    await this.service.swap(item1, item2);

    return {
      statusCode: 200,
      message: '成功'
    };
  }

  @ApiOperation({ summary: '树结构数据' })
  @Get('tree')
  async treelist(@Req() req?: Request, @Res() res?: Response) {
    // ?owner=organization_wPBGK1

    console.log(`0-0-0-0-0--`, req.query);

    const data = await this.service.list(
      {
        ...req.query,
        parentName: null,
        order: { parent_name: 'ASC', seq: 'ASC', id: 'ASC' }
      },
      {}
    );

    console.log(`0-0-0-0-0--`, data);

    const data2 = await this.service.list(
      {
        ...req.query,
        size: null,
        order: { parent_name: 'ASC', seq: 'ASC', id: 'ASC' }
      },
      {}
    );

    res.status(200).json({
      statusCode: 200,
      message: '成功',
      data: { ...data, list: listToTree4(data2.list) }
    });
  }

  @ApiOperation({ summary: '扁平化的树' })
  @Get('tree/flat')
  async flatTree(@Query() query: any) {
    const data = await this.service.list({
      ...query,
      order: { parent_name: 'ASC', seq: 'ASC', id: 'ASC' }
    });
    return {
      statusCode: 200,
      message: '成功',
      data: data.list.map((item) => {
        const newItem = {
          ...item,
          id: item.name,
          parentId: item.parent,
          key: item.id || item.name
        };
        delete newItem.parent;
        return newItem;
      })
    };
  }
}
