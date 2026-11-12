import { ApiProperty } from "@nestjs/swagger";
import { Entity, CreateDateColumn, Column, ManyToOne, JoinColumn, JoinTable, OneToOne, OneToMany, PrimaryGeneratedColumn, Index } from "typeorm";

import { Place } from "./Place";

@Entity()
export class PlacePicture {
    @ApiProperty({ description: 'ID', example: '' })
    @PrimaryGeneratedColumn('uuid', { comment: "ID" })
    id: string;

    @ApiProperty({ description: '路径', example: '' })
    @Column({ name: "path", type: 'text', nullable: false, comment: "路径", unique: true })
    path: string;

    @ApiProperty({ description: '名称', example: '' })
    @Column({ name: "name", nullable: false, comment: "名称" })
    name: string;

    @ApiProperty({ description: '内容类型', required: false, example: '' })
    @Column({ name: "mimetype", comment: "内容类型", nullable: true })
    mimetype: string;

    @Index()
    @ApiProperty({ description: '地点', example: '' })
    @Column({ name: "place_id", nullable: false, comment: "地点" })
    placeId: string;

    @ApiProperty({ description: '排列', required: false, example: '' })
    @Column({ name: "rank", nullable: true, comment: "排列", default: 0 })
    rank: number;

    @ManyToOne(type => Place, place => place.pictures, { createForeignKeyConstraints: false })
    @JoinColumn({ name: 'place_id' })
    place: Place;

    @CreateDateColumn({ name: 'create_date', comment: "上传时间", nullable: true })
    createDate: Date;
}
