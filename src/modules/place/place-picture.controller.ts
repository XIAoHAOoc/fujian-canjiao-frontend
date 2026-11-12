import { Controller, Get, Res, Req, HttpStatus, Post, HttpCode, UseInterceptors, UploadedFiles, UploadedFile, Delete, Query, Param, Body } from '@nestjs/common';

import { PlacePictureService } from './place-picture.service';
import { CommonController } from '../common/common.controller';
import { FilesInterceptor } from '@nestjs/platform-express'; 
import { memoryStorage } from 'multer';
import { PlacePicture } from 'src/entities/PlacePicture';
import { query, Request, Response } from 'express';

import * as fs from 'fs';
import * as path from 'path';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PlacePictureListDto, PlacePictureOneByPlaceIdDto } from './dto/PlacePictureDto';
import { ControllerMetadata } from 'src/decorator/decorator';

const ImgPath = 'uploads/places/images';
const FakePath = 'place/pictures/img/';
const FakeTimgPath = 'place/pictures/timg/';
@ApiTags('位置/坐标相册')
@ControllerMetadata('位置/坐标相册')
@Controller('place/pictures')
export class PlacePictureController extends CommonController<PlacePictureService> {

    constructor(readonly service: PlacePictureService) {
        super(service)
    }

    /**
     * @api {get}  分页
     * @apiVersion 1.0.0
     * @apiName users_list
     * @apiGroup User 
     * 
     */
    @ApiOperation({ summary: '分页列表' })
    @Get()
    async all(@Query() query: PlacePictureListDto) {
        let data = await this.service.list(query);
        let list = data.list.map((item: PlacePicture) => {
            return {
                ...item,
                path: item.path.replace(ImgPath, FakePath),
                timg: item.path.replace(ImgPath, FakeTimgPath),
            }
        })
        return {
            statusCode: 200,
            message: '成功',
            data: list
        }
    }

    /**
     * @api {get}  分页
     * @apiVersion 1.0.0
     * @apiName users_list
     * @apiGroup User 
     * 
     */
    @ApiOperation({ summary: '根据placeId地方查数据' })
    @Get(':placeId')
    async oneByPlaceId(@Param() params: PlacePictureOneByPlaceIdDto) {
        let data = await this.service.findBy({
            where: {
                placeId: params.placeId
            },
            order: {
                rank: "ASC",
                id: "ASC",
            }
        });

        let list = data.map((item: PlacePicture) => {
            return {
                ...item,
                path: item.path.replace(ImgPath, FakePath),
                timg: item.path.replace(ImgPath, FakeTimgPath),
            }
        });

        return {
            statusCode: 200,
            message: '成功',
            data: list
        }
    }

    @ApiOperation({ summary: 'img' })
    @Get('img/*')
    async img(@Req() req: Request, @Res() res: Response) {
        // fs.writeFile('')
        let imgPath = req.url.replace(FakePath, '');
        imgPath = path.join(ImgPath, imgPath)

        if (fs.existsSync(imgPath)) {
            let buf = fs.readFileSync(imgPath);
            res.send(buf);
        } else {
            res.sendStatus(404);
        }
    }

    @ApiOperation({ summary: 'timg' })
    @Get('timg/*')
    async timg(@Req() req: Request, @Res() res: Response) {
        // fs.writeFile('')
        let url = req.url.replace(FakeTimgPath, '').replace(/^\/*/g, '');

        let pathParse = path.parse(url);

        let realPath = path.join(ImgPath, pathParse.dir, `${pathParse.name}-120${pathParse.ext}`);

        console.log(req.url, url, realPath);

        // console.log(path.join(parsePath.dir, `${parsePath.name}-120${parsePath.ext}`));
        if (fs.existsSync(realPath)) {
            let buf = fs.readFileSync(realPath);
            res.send(buf);
        } else {
            res.sendStatus(404);
        }
    }

    @ApiOperation({ summary: '删除数据' })
    @Delete()
    async removeMany(@Query() query) {
        let { path } = query;
        console.log(path);
        this.service.removeByPath(<string>path);
        return {
            statusCode: 200,
            message: '成功'
        }

    }

    @ApiOperation({ summary: '排序' })
    @Post('rank')
    async rank(@Body() body) {
        let { list } = body;
        // console.log(req.body);
        await this.service.save(body.map(({ id, rank }) => ({ id, rank })))
        return {
            statusCode: 200,
            message: '成功'
        }
    }

    /**
     *
     * @api {post} /place/pictures/upload 上传文件
     * @apiVersion 1.0.0
     * @apiGroup file
     *
     * @apiParam {String} kind 类型(jpg,图片 docs,文件)
     * @apiParam {File} file 文件
     *
     * @apiSuccess {String} msg 返回信息
     * @apiSuccess {List} data 返回数据
     * @apiSuccess {String} data.filePath 文件地址
     * @apiSuccess {String} data.fileName 文件名
     * 
     */
    @ApiOperation({ summary: '上传文件' })
    @Post('upload')
    @UseInterceptors(FilesInterceptor('image', 1, { storage: memoryStorage() }))
    async uploadImg(@UploadedFiles() image, @Req() req, @Res() res) {
        let { placeId } = req.query;

        if (image && placeId) {
            await this.service.uploadImg(image[0], { placeId });
            res.status(200).send({
                data: image.name,
                msg: '成功'
            });
        } else {
            res.status(500).send({});
        }
    }

}
