import {
  Controller,
  Get,
  Response,
  Request,
  HttpStatus,
  Post,
  HttpCode,
  UseInterceptors,
  UploadedFiles,
  UploadedFile,
  Param,
  Body,
  Query
} from '@nestjs/common';

import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ControllerMetadata } from 'src/decorator/decorator';
import { CommonController } from '../common/common.controller';
import { EmergencyManualService } from './emergency-manual.service';
// tslint:disable-next-line: no-var-requires
@ApiTags('应急手册')
@ControllerMetadata('应急手册')
@Controller('emergency-manual')
export class EmergencyManualController extends CommonController<EmergencyManualService> {
  constructor(private readonly emergencyManualService: EmergencyManualService) {
    super(emergencyManualService);
  }

  /**
   *
   * @api {get} /emergency-manual/safety/distance 北美应急手册获取安全距离
   * @apiVersion 1.0.0
   * @apiGroup emergencyManual
   *
   * @apiParam {String} facName 物质名
   * @apiParam {String} leakageType 泄露类型(1,小型泄露 2,大型泄露)
   * @apiParam {String} timeType 时间类型(1,日间 2,夜间)
   * @apiParam {String} windSpeed 风速
   * @apiParam {String} [container] 容器(1,铁路储车 2,公路槽车 3,农业储车 4,多个吨钢瓶 5,多个小型钢瓶)
   *
   * @apiSuccess {String} isolation 隔离距离(m)
   * @apiSuccess {String} protection 保护距离(m)
   *
   */
  @ApiOperation({ summary: '北美应急手册获取安全距离' })
  @Get('safety/distance')
  async safetyDistance(@Query() query) {
    try {
      const data = await this.emergencyManualService.safetyDistance(query);
      return {
        code: 200,
        msg: '成功',
        data
      };
    } catch (e) {
      return {
        code: 500,
        msg: e.message
      };
    }
  }

  /**
   *
   * @api {get} /emergency-manual/factor 应急隔离物质列表
   * @apiVersion 1.0.0
   * @apiGroup emergencyManual
   *
   * @apiSuccess {String} facName 物质名
   * @apiSuccess {String} number 编号
   *
   */
  @ApiOperation({ summary: '应急隔离物质列表' })
  @Get('factor')
  async emergencyFactor() {
    try {
      const data = await this.emergencyManualService.emergencyFactor();
      return {
        code: 200,
        msg: '成功',
        data
      };
    } catch (e) {
      return {
        code: 500,
        msg: e.message
      };
    }
  }
}
