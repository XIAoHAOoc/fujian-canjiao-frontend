import { ApiProperty } from "@nestjs/swagger";
import { Entity, PrimaryGeneratedColumn, Column, OneToOne, UpdateDateColumn, TreeParent, Tree, OneToMany, JoinColumn, ManyToOne, Index, Unique, CreateDateColumn, TreeChildren } from "typeorm";
import { Place } from './Place';
import { PlaceCollection } from './PlaceCollection';

export enum Type {
    FOLDER = "Folder", //目录
    POLYGON = "Polygon", // 多边形
    POINT = "Point", // 点
    LINESTRING = "LineString", // 路径/折线
    MULTIPOLYGON = "MultiPolygon", // 多面体,多个Polygon
    MULTILINESTRING = "MultiLineString", // 多面体,多个Polygon
}

@Entity()
@Tree("closure-table")
export class PlaceDirectory {
    @ApiProperty({ description: '主键ID', example: '' })
    @PrimaryGeneratedColumn("uuid", { comment: "主键ID" })
    id: string;

    @ApiProperty({ description: '键值', required: false, example: '' })
    @Column({ name: "key", nullable: true, comment: "键值" })
    key: string;

    @ApiProperty({ description: '名称', example: '' })
    @Column({ name: "name", comment: "名称" })
    name: string;

    @ApiProperty({ description: '分类', example: '' })
    @Column("enum", { name: "Type", nullable: false, enum: Type, comment: "分类" })
    type: string;

    @Index()
    @ApiProperty({ description: '上级ID', required: false, example: '' })
    @Column({ name: "parentId", nullable: true, comment: "上级ID" })
    parentId: string;

    @ApiProperty({ description: '地理图像ID', required: false, example: '' })
    @Column({ name: "place_id", nullable: true, comment: "地理图像ID", unique: true })
    // @Index({ unique: true })
    placeId: string;

    @Index()
    @ApiProperty({ description: '集合', example: '' })
    @Column({ name: "collection_id", nullable: false, comment: "集合" })
    collectionId: string;

    @ManyToOne(type => PlaceDirectory, dir => dir.children, { createForeignKeyConstraints: false })
    @JoinColumn({ name: 'parentId' })
    @TreeParent()
    parent: PlaceDirectory;

    @OneToMany(type => PlaceDirectory, dir => dir.parent)
    @TreeChildren()
    children: PlaceDirectory[];

    @OneToOne(type => Place, { eager: true, cascade: true, createForeignKeyConstraints: false })
    @JoinColumn({ name: 'place_id' })
    place: Place;

    @ManyToOne(type => PlaceCollection, collection => collection.placeDirectories, { createForeignKeyConstraints: false })
    @JoinColumn({ name: 'collection_id' })
    placeCollection: PlaceCollection;
}
