import { Controller, Get, Response, Request, HttpStatus, Post, HttpCode, UseInterceptors, UploadedFiles, UploadedFile, Param, Body } from '@nestjs/common';
import { PlaceService } from './place.service';  
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PlaceBindKindDto, PlaceCollectionIdDto, PlaceUpdateCollectionTitleDto } from './dto/PlaceDto';
import { ControllerMetadata } from 'src/decorator/decorator';
import { CommonController } from '../common/common.controller';
// tslint:disable-next-line: no-var-requires
@ApiTags('位置/坐标')
@ControllerMetadata('位置/坐标')
@Controller('places')
export class PlaceController extends CommonController<PlaceService> {

    constructor(private readonly placeService: PlaceService) {
        super(placeService)
     }

    /**
     *
     * @api {get} /places/collections 查看坐标集合列表数据
     * @apiVersion 1.0.0
     * @apiGroup place
     *
     * @apiSuccess {String} msg 返回信息
     * @apiSuccess {List} data 返回数据
     * @apiSuccess {String} data.id 主键ID
     * @apiSuccess {String} data.name 名称
     * @apiSuccess {String} data.createMode 创建方式(0,文件导入 1,手工录入)
     * @apiSuccess {String} data.createDate 创建日期
     * @apiSuccess {String} data.updatedDate 更新日期
     * @apiSuccess {String} data.fileName 文件名
     */
    @ApiOperation({ summary: '查看坐标集合列表数据' })
    @Get('collections')
    async collections() {
        try {
            let data = await this.placeService.collections();
            return {
                code: 200,
                msg: '成功',
                data
            }
        } catch (e) {
            return {
                code: 500,
                msg: e.message
            }
        }
    }

    /**
     *
     * @api {get} /places/kinds 查看坐标类型集合
     * @apiVersion 1.0.0
     * @apiGroup place
     *
     * @apiSuccess {String} msg 返回信息
     * @apiSuccess {List} data 返回数据
     * @apiSuccess {String} data.id 主键ID
     * @apiSuccess {String} data.key 关键词
     * @apiSuccess {String} data.name 名称
     */
    @ApiOperation({ summary: '查看坐标类型集合' })
    @Get('kinds')
    async kinds() {
        try {
            let data = await this.placeService.kinds();
            return {
                code: 200,
                msg: '成功',
                data
            }
        } catch (e) {
            return {
                code: 500,
                msg: e.message
            }
        }
    }

    /**
     *
     * @api {get} /places/rawlayers/:collectionId 查看坐标集合内坐标数据
     * @apiVersion 1.0.0
     * @apiGroup place
     *
     * @apiSuccess {String} msg 返回信息
     * @apiSuccess {List} data 返回数据
     * @apiSuccess {String} data.id 主键ID
     * @apiSuccess {String} data.name 名称
     * @apiSuccess {String} data.createMode 创建方式(0,文件导入 1,手工录入)
     * @apiSuccess {String} data.createDate 创建日期
     * @apiSuccess {String} data.updatedDate 更新日期
     * @apiSuccess {String} data.fileName 文件名
     */
    @ApiOperation({ summary: '查看坐标集合内坐标数据' })
    @Get('rawlayers/:collectionId')
    async rawlayers(@Param() params: PlaceCollectionIdDto) {
        try {
            let data = await this.placeService.rawlayers(params);
            return {
                code: 200,
                msg: '成功',
                data
            }
        } catch (e) {
            return {
                code: 500,
                msg: e.message
            }
        }
    }

    /**
     *
     * @api {post} /places/save 保存数据
     * @apiVersion 1.0.0
     * @apiGroup place
     *
     * @apiParam {String} type 分类(production 生产工艺,plan 应急预案)
     * @apiParam {String} relation_id 关联ID
     *
     * @apiSuccess {String} msg 返回信息
     * @apiSuccess {List} data 返回数据
     * @apiSuccess {String} data.id 主键ID
     * @apiSuccess {String} data.name 名称
     * @apiSuccess {String} data.type 分类(production 生产工艺,plan 应急预案)
     * @apiSuccess {String} data.path 文件路径
     * @apiSuccess {String} data.relation_id 关联ID
     */
    @ApiOperation({ summary: '保存数据' })
    @Post('save')
    async save(@Body() body) {
        try {
            let data = await this.placeService.save(body);
            return {
                code: 200,
                msg: '成功',
                data
            }
        } catch (e) {
            return {
                code: 500,
                msg: e.message
            }
        }
    }

    /**
     *
     * @api {post} /places/collection/title/update 修改坐标集合标题
     * @apiVersion 1.0.0
     * @apiGroup place
     *
     * @apiParam {String} name 名字
     * @apiParam {String} collectionId 集合ID
     *
     */
    @ApiOperation({ summary: '修改坐标集合标题' })
    @Post('collection/title/update')
    async updateCollectionTitle(@Body() body: PlaceUpdateCollectionTitleDto) {
        try {
            await this.placeService.updateCollectionTitle(body);
            return {
                code: 200,
                msg: '成功'
            }
        } catch (e) {
            return {
                code: 500,
                msg: e.message
            }
        }
    }

    /**
     *
     * @api {post} /places/kind/bind 绑定类型
     * @apiVersion 1.0.0
     * @apiGroup place
     *
     * @apiParam {List} geoList 坐标数据
     * @apiParam {String} type 类型KEY
     *
     * @apiSuccess {String} msg 返回信息
     */
    @ApiOperation({ summary: '绑定类型' })
    @Post('kind/bind')
    async bindKind(@Body() body: PlaceBindKindDto) {
        try {
            await this.placeService.bindKind(body);
            return {
                code: 200,
                msg: '成功'
            }
        } catch (e) {
            return {
                code: 500,
                msg: e.message
            }
        }
    }
    /**
     *
     * @api {post} /places/collection/delete 删除集合
     * @apiVersion 1.0.0
     * @apiGroup place
     *
     * @apiParam {List} geoList 坐标数据
     * @apiParam {String} type 类型KEY
     *
     * @apiSuccess {String} msg 返回信息
     */
    @ApiOperation({ summary: '删除集合' })
    @Post('collection/delete')
    async deleteCollection(@Body() body: PlaceCollectionIdDto) {
        try {
            await this.placeService.deleteCollection(body);
            return {
                code: 200,
                msg: '成功'
            }
        } catch (e) {
            return {
                code: 500,
                msg: e.message
            }
        }
    }

    /**
     *
     * @api {post} /places/collection/deleteMany 删除一个或多个PlaceDirectory数据
     * @apiVersion 1.0.0
     * @apiGroup place
     *
     * @apiParam {List} geoList 要删除的PlaceDirectory集合
     *
     * @apiSuccess {String} msg 返回信息
     */
     @ApiOperation({ summary: '删除位置PlaceDirectory' })
     @Post('collection/deleteMany')
     async deleteManyCollection(@Body() body: PlaceCollectionIdDto) {
         try {
             await this.placeService.deleteManyCollection(body);
             return {
                 code: 200,
                 msg: '成功'
             }
         } catch (e) {
             return {
                 code: 500,
                 msg: e.message
             }
         }
     }

}
