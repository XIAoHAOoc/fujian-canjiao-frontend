import { Request, Response } from 'express';
import { CommonService } from './common.service';
import {
  Delete,
  Get,
  Post,
  Req,
  Res,
  Query,
  Param,
  Body,
  UploadedFiles,
  UseInterceptors
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ListDto } from './dto/list-dto';
import { Like, IsNull } from 'typeorm';
import { ArrayColumnSaveDto } from './common.dto';
import urlencode from 'urlencode';
import { FilesInterceptor } from '@nestjs/platform-express';

export abstract class CommonController<T extends CommonService<any>> {
  constructor(protected service: T) {}

  @ApiOperation({ summary: '获取所有数据' })
  @Get()
  async all(...args: any[]): Promise<any> {
    const data = await this.service.all();
    return {
      statusCode: 200,
      message: '成功',
      data
    };
  }

  @ApiOperation({ summary: '查找一条数据' })
  @Get('find')
  async findOne(@Query() query: any) {
    let data: any;

    if (Object.keys(query).length > 0) {
      data = await this.service.findOneBy(query);
    }

    return {
      statusCode: 200,
      message: '成功',
      data
    };
  }

  async list(body: any): Promise<any>;

  @ApiOperation({ summary: '分页列表' })
  @Get('list')
  async list(@Req() req?: Request, @Res() res?: Response, @Query() query?: ListDto) {
    // req.query.owner = res.locals.owner;

    const user = <any>req.user;
    if (!req.query.owner) {
      req.query.owner = user?.owner;
    }

    const data = await this.service.list(req.query, {}, user);
    res.status(200).json({
      statusCode: 200,
      message: '成功',
      data: data
    });
  }

  @ApiOperation({ summary: '分页列表POST版本' })
  @Post('list')
  async postlist(@Req() req: Request, @Res() res: Response) {
    const user = <any>req.user;
    if (!req.query.owner) {
      req.query.owner = user?.owner;
    }

    const data = await this.service.list(req.body, {}, user);
    res.status(200).json({
      statusCode: 200,
      message: '成功',
      data: data
    });
  }

  @ApiOperation({ summary: '表头' })
  @Get('columns')
  async columns(@Req() req: Request, @Res() res: Response) {
    const data = await this.service.columns(req.query);

    res.status(200).json({
      statusCode: 200,
      message: '成功',
      data
    });
  }

  @ApiOperation({ summary: '表单字段' })
  @Get('fields')
  async fields(@Req() req: Request, @Res() res: Response) {
    const data = await this.service.fields(req.query);
    res.status(200).json({
      statusCode: 200,
      message: '成功',
      data: data.list
    });
  }

  @ApiOperation({ summary: '搜索' })
  @Post('search')
  async search(@Req() req: Request, @Res() res: Response) {
    const {
      name,
      relation,
      query,
      optionKey,
      optionName,
      searchField,
      searchValue,
      filters = {}
    } = req.body;
    req.body.filters = { ...req.body.filters };
    //, owner: res.locals.owner

    let data;

    console.log(req.body);

    if (searchField) {
      data = await this.service.fullsearch(req.body);
    } else {
      data = await this.service.search(name, relation, query);
    }

    res.status(200).json({
      statusCode: 200,
      message: '成功',
      data
    });
  }

  @ApiOperation({ summary: '关联关系' })
  @Get('relations')
  async relations(@Body() body) {
    const data = await this.service.relations(body);

    return {
      statusCode: 200,
      message: '成功',
      data
    };
  }

  @ApiOperation({ summary: '删除关联的表的一条数据' })
  @Delete('relation')
  async deleteRelation(@Req() req: Request, @Res() res: Response) {
    const data = await this.service.deleteRelation(req.body);

    res.status(200).json({
      statusCode: 200,
      message: '成功',
      data
    });
  }

  @ApiOperation({ summary: 'sodas' })
  @Post('relation')
  async saveRelation(@Req() req: Request, @Res() res: Response) {
    const data = await this.service.addRelationValue(req.body);

    res.status(200).json({
      statusCode: 200,
      message: '成功',
      data
    });
  }

  @ApiOperation({ summary: '关联关系' })
  @Get('json_value_list')
  async arr(@Body() body) {
    const data = await this.service.relations(body);

    return {
      statusCode: 200,
      message: '成功',
      data
    };
  }

  async save(body: any): Promise<any>;
  // async save(req: Request, res: Response, body?: any): Promise<any>;

  @ApiOperation({ summary: '保存数据' })
  @Post()
  async save(@Req() req?: Request) {
    const { username, owner } = <any>req.user || {};
    const { id, name } = <any>req.query;

    req.body.organization = owner;
    req.body.username = username;

    let data = {};

    if (id || name) {
      data = await this.service.update(req.query, req.body);
    } else {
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
  async remove(@Param('id') id: string, @Req() req?: Request) {
    await this.service.remove(id);
    return {
      statusCode: 200,
      message: '成功'
    };
  }

  @ApiOperation({ summary: '删除多条数据' })
  @Delete()
  async removeMany(@Req() req: Request): Promise<any> {
    const { rows } = req.body;
    if (rows?.length > 0) {
      await this.service.removeMany(rows);
    } else if (Object.keys(req.query).length > 0) {
      await this.service.removeByPrimaryKeys(req.query);
    }

    return {
      statusCode: 200,
      message: '成功'
    };
  }

  @ApiOperation({ summary: '查找一条数据' })
  @Get(':id')
  async one(@Req() req: Request, @Res() res: Response) {
    const { id } = req.params;
    const data = await this.service.one(id);

    res.status(200).json({
      statusCode: 200,
      message: '成功',
      data
    });
  }

  @ApiOperation({ summary: '数组字段添加一项' })
  @ApiParam({ name: 'column', description: '本实体数组字段名' })
  @Post('add/:column')
  async simpleArrayPush(
    @Param('column') column: string,
    @Query() query: ArrayColumnSaveDto,
    @Body() values: any
  ) {
    await this.service.puthToArray({ column, ...query }, values);

    return {
      statusCode: 200,
      message: '成功'
      // data
    };
  }

  @ApiOperation({ summary: '数组字段移除一项' })
  @ApiParam({ name: 'column', description: '本实体数组字段名' })
  @Post('remove/:column')
  async simpleArrayPush2(
    @Param('column') column: string,
    @Query() query: ArrayColumnSaveDto,
    @Body() values: any
  ) {
    await this.service.removeToArray({ column, ...query }, values);

    return {
      statusCode: 200,
      message: '成功'
      // data
    };
  }

  @ApiOperation({ summary: '导出模板数据.xlsx' })
  @Get('export/template')
  async exportTemplate(@Req() req, @Res() res) {
    let filename = urlencode.encode(req.query.filename + '模板.xlsx');

    let buffer = await this.service.exportTemplate();

    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment;filename=${filename}`
    });

    res.send(buffer);
  }

  @ApiOperation({ summary: '导入数据.xlsx' })
  @Post('import')
  @UseInterceptors(FilesInterceptor('xlsx'))
  async upload(@UploadedFiles() files, @Body() body: any) {
    try {
      await this.service.import(files[0]);
      return {
        statusCode: 200,
        message: '成功'
      };
    } catch (error) {
      // console.error(error);
      return {
        statusCode: 500,
        message: error.message,
        error: error.code
      };
    }
  }

  @ApiOperation({ summary: '导出数据.xlsx' })
  @Get('export/list')
  async exportList(@Req() req, @Res() res) {
    let filename = urlencode.encode(req.query.filename + '数据.xlsx');
    let buffer = await this.service.exportList(req.query);

    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment;filename=${filename}`
    });

    res.send(buffer);
  }
}
