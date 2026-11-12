import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EmergencyManual } from 'src/entities/EmergencyManual';
import { EmergencyManualService } from './emergency-manual.service';
import { EmergencyManualController } from './emergency-manual.controller';

@Module({
    imports: [
        TypeOrmModule.forFeature([EmergencyManual])
    ],
    providers: [EmergencyManualService],
    controllers: [EmergencyManualController],
    exports: [EmergencyManualService]
})

export class EmergencyManualModule { }