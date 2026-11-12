import { Entity, PrimaryGeneratedColumn, Column, UpdateDateColumn, TreeParent, Tree, OneToMany, JoinColumn, ManyToOne, Index, Unique, CreateDateColumn } from "typeorm";
import { Place } from './Place';
import { PlaceDirectory } from './PlaceDirectory'; 
import { ApiProperty } from "@nestjs/swagger";

export enum CreateMode {
    MANUAL = 1, // 人工创建
    IMPORT = 2, // 导入
}

@Entity()
export class PlaceCollection {
    @ApiProperty({ description: 'UUID', example: '' })
    @PrimaryGeneratedColumn('uuid', { comment: "UUID" })
    id: string;

    @ApiProperty({ description: '名称', example: '' })
    @Column({ name: "name", comment: "名称" })
    name: string;

    @ApiProperty({ description: '集合', required: false, example: '' })
    @Column("enum", { name: "create_mode", enum: CreateMode, nullable: true, comment: "创建方式" })
    createMode: number;

    @CreateDateColumn({ name: "create_date", comment: "创建日期" })
    createDate: Date;

    @UpdateDateColumn({ name: 'updated_date', comment: "更新日期" })
    updatedDate: Date;

    @ApiProperty({ description: '文件名', required: false, example: '' })
    @Column({ name: "file_name", comment: "文件名", nullable: true })
    fileName: string;

    @Index()
    @ApiProperty({ description: '园区', required: false, example: '' })
    @Column({ name: 'park_id', nullable: true, comment: "园区" })
    parkId: string; 

    @OneToMany(type => Place, place => place.placeCollection)
    places: Place[];

    @OneToMany(type => PlaceDirectory, dir => dir.placeCollection)
    placeDirectories: PlaceDirectory[];
}