import { Injectable, Inject } from '@nestjs/common';
import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { CommonService } from '../common/common.service';
import { EmergencyManual } from 'src/entities/EmergencyManual';

@Injectable()
export class EmergencyManualService extends CommonService<EmergencyManual> {
    @InjectRepository(EmergencyManual)
    private readonly emergencyManualRepository: Repository<EmergencyManual>;

    //北美应急手册获取安全距离
    async safetyDistance(params) {
        try {
            let { leakageType, timeType, windSpeed, container, facName } = params;
            windSpeed = parseFloat((windSpeed * 3.6).toFixed(2));
            let otherMatch: any = {};
            if (container) {
                otherMatch.container = container;
                if (windSpeed < 10) {
                    otherMatch.windSpeedType = 1
                } else if (windSpeed >= 10 && windSpeed <= 20) {
                    otherMatch.windSpeedType = 2
                } else {
                    otherMatch.windSpeedType = 3
                }
            }
            let isolationData = await this.emergencyManualRepository.findOneBy({
                nameZh: facName,
                leakageType,
                evacuationType: 1,
                ...otherMatch
            });
            let protectionData = await this.emergencyManualRepository.findOneBy({
                nameZh: facName,
                leakageType,
                evacuationType: 2,
                timeType,
                ...otherMatch
            });
            return { isolation: isolationData.distance, protection: protectionData.distance };
        } catch (error) {
            console.error(error);
        }
    }

    //应急隔离物质列表
    async emergencyFactor() {
        let list = await this.emergencyManualRepository.createQueryBuilder("p").groupBy("p.name_zh").select(["p.number", "p.nameZh"]).getMany();
        return list.map(item => {
            return {
                facName: item.nameZh,
                number: item.number
            };
        })
    }


}
