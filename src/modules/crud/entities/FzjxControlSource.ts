import { Column, Entity } from "typeorm";

@Entity("fzjx_control_source", { schema: "fujiancanjiao" })
export class FzjxControlSource {
  @Column("int", { primary: true, name: "event_id", comment: "事件id" })
  eventId: number;

  @Column("varchar", {
    name: "source_image",
    nullable: true,
    comment: "控制源头事故_效果动态图",
    length: 255,
  })
  sourceImage: string | null;

  @Column("varchar", {
    name: "source_location",
    nullable: true,
    comment: "控制源头事故_效果动态图经纬度坐标",
    length: 255,
  })
  sourceLocation: string | null;

  @Column("varchar", {
    name: "entrance_details",
    nullable: true,
    comment: "队伍入场内容",
    length: 255,
  })
  entranceDetails: string | null;

  @Column("varchar", {
    name: "entrance_image_a",
    nullable: true,
    comment: "队伍入场图片a",
    length: 255,
  })
  entranceImageA: string | null;

  @Column("varchar", {
    name: "entrance_image_b",
    nullable: true,
    comment: "队伍入场图片b",
    length: 255,
  })
  entranceImageB: string | null;

  @Column("varchar", {
    name: "goods_details",
    nullable: true,
    comment: "选择物资内容",
    length: 255,
  })
  goodsDetails: string | null;

  @Column("varchar", {
    name: "goods_image_a",
    nullable: true,
    comment: "选择物资的图片a",
    length: 255,
  })
  goodsImageA: string | null;

  @Column("varchar", {
    name: "goods_image_b",
    nullable: true,
    comment: "选择物资的图片b",
    length: 255,
  })
  goodsImageB: string | null;

  @Column("varchar", {
    name: "check_details",
    nullable: true,
    comment: "环境排查内容",
    length: 255,
  })
  checkDetails: string | null;

  @Column("varchar", {
    name: "check_image_a",
    nullable: true,
    comment: "环境排查动态图",
    length: 255,
  })
  checkImageA: string | null;

  @Column("varchar", {
    name: "check_image_b",
    nullable: true,
    comment: "环境排查额外图片",
    length: 255,
  })
  checkImageB: string | null;

  @Column("varchar", {
    name: "control_details",
    nullable: true,
    comment: "执行源头控制内容",
    length: 255,
  })
  controlDetails: string | null;

  @Column("varchar", {
    name: "control_image_a",
    nullable: true,
    comment: "执行源头控制动态图",
    length: 255,
  })
  controlImageA: string | null;

  @Column("varchar", {
    name: "control_image_b",
    nullable: true,
    comment: "执行源头控制额外图片",
    length: 255,
  })
  controlImageB: string | null;
}
