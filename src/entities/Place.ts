import { Entity, PrimaryGeneratedColumn, Column, TreeChildren, TreeParent, Tree, OneToMany, JoinColumn, ManyToOne, Index, Unique, ManyToMany, JoinTable } from "typeorm";
import { PlaceKind } from "./PlaceKind";
import { PlaceCollection } from "./PlaceCollection"; 
import { PlacePicture } from "./PlacePicture";
import { ApiProperty } from "@nestjs/swagger";

export enum Type {
    POLYGON = "Polygon", // 多边形
    POINT = "Point", // 点
    LINESTRING = "LineString", // 路径/折线
    MULTIPOLYGON = "MultiPolygon", // 多面体,多个Polygon
    MULTILINESTRING = "MultiLineString", // 多面体,多个Polygon
}

@Entity()
export class Place {
    @ApiProperty({ description: '主键ID', example: '' })
    @PrimaryGeneratedColumn("uuid", { comment: "ID" })
    id: string;

    @ApiProperty({ description: '名称', example: '' })
    @Column({ name: "name", comment: "名称" })
    @Index()
    name: string;

    @ApiProperty({ description: '分类', required: false, example: '' })
    @Column("enum", { name: "type", nullable: true, enum: Type, comment: "分类" })
    @Index()
    type: string;

    @Index()
    @ApiProperty({ description: '分类(folder,空节点 park,园区 company,企业 site,站点 mirror,反射镜 rain,雨水管 sewage,污水管 steam,蒸汽管 risk,风险物质 installation,装置区 portable,便携设备  evacuation,疏散路线  monitor,监测设备 installationUnit,装置单元 waste,废气废水排口 partition,分区 sensitive,敏感点 management,管委会楼 enforcement,执法局 fire,消防队 ambulance,救护队)', required: false, example: '' })
    @Column({ name: "kind", nullable: true, comment: "分类(folder,空节点 park,园区 company,企业 site,站点 mirror,反射镜 rain,雨水管 sewage,污水管 steam,蒸汽管 risk,风险物质 installation,装置区 portable,便携设备  evacuation,疏散路线  monitor,监测设备 installationUnit,装置单元 waste,废气废水排口 partition,分区 sensitive,敏感点 management,管委会楼 enforcement,执法局 fire,消防队 ambulance,救护队)" })
    kind: number;

    @ApiProperty({ description: '详细地址', required: false, example: '' })
    @Column({ name: "addr", nullable: true, comment: "详细地址" })
    addr: string;

    @Index()
    @ApiProperty({ description: '关联表ID', required: false, example: '' })
    @Column({ name: "relation_id", nullable: true, comment: "关联表ID" })
    relationId: string;

    @Index()
    @ApiProperty({ description: '上级ID', required: false, example: '' })
    @Column({ name: "collection_id", nullable: true, comment: "上级ID" })
    collectionId: string;

    @ApiProperty({ description: '图标', required: false, example: '' })
    @Column({ name: "icon", nullable: true, comment: "图标" })
    icon: string;

    @ApiProperty({ description: '几何', required: false, example: '' })
    @Column("geometry", {
        nullable: false
    })
    @Index({
        spatial: true
    })
    geom: object;

    @ManyToOne(type => PlaceKind, kind => kind.places, { createForeignKeyConstraints: false })
    @JoinColumn({ name: 'kind' })
    placeKind: PlaceKind;

    @ManyToOne(type => PlaceCollection, collection => collection.places, { createForeignKeyConstraints: false })
    @JoinColumn({ name: 'collection_id' })
    placeCollection: PlaceCollection; 

    @OneToMany(type => PlacePicture, placePicture => placePicture.place)
    pictures: PlacePicture[];
}
