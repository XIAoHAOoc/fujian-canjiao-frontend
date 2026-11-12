import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("emulation", { schema: "fujiancanjiao" })
export class Emulation {
  @PrimaryGeneratedColumn({ type: "int", name: "event_id", comment: "事件id" })
  eventId: number;

  @Column("varchar", {
    name: "event_link",
    nullable: true,
    comment: "事件环节",
    length: 255,
  })
  eventLink: string | null;

  @Column("varchar", {
    name: "event_action",
    nullable: true,
    comment: "事件动作",
    length: 255,
  })
  eventAction: string | null;

  @Column("varchar", {
    name: "effect_image",
    nullable: true,
    comment: "效果动态图",
    length: 255,
  })
  effectImage: string | null;

  @Column("varchar", {
    name: "effect_location",
    nullable: true,
    comment: "效果动态图经纬度坐标",
    length: 255,
  })
  effectLocation: string | null;

  @Column("varchar", {
    name: "action_value",
    nullable: true,
    comment: "该动作正下方文本内容",
    length: 255,
  })
  actionValue: string | null;

  @Column("varchar", {
    name: "action_image_a",
    nullable: true,
    comment: "该动作提供的图片a",
    length: 255,
  })
  actionImageA: string | null;

  @Column("varchar", {
    name: "image_location_a",
    nullable: true,
    comment: "该动作提供的图片a经纬度坐标",
    length: 255,
  })
  imageLocationA: string | null;

  @Column("varchar", {
    name: "action_image_b",
    nullable: true,
    comment: "该动作提供的图片b",
    length: 255,
  })
  actionImageB: string | null;

  @Column("varchar", {
    name: "image_location_b",
    nullable: true,
    comment: "该动作提供的图片b经纬度坐标",
    length: 255,
  })
  imageLocationB: string | null;

  @Column("varchar", {
    name: "action_image_c",
    nullable: true,
    comment: "该动作提供的图片c",
    length: 255,
  })
  actionImageC: string | null;

  @Column("varchar", {
    name: "image_location_c",
    nullable: true,
    comment: "该动作提供的图片c经纬度坐标",
    length: 255,
  })
  imageLocationC: string | null;

  @Column("varchar", {
    name: "action_image_d",
    nullable: true,
    comment: "该动作提供的图片d",
    length: 255,
  })
  actionImageD: string | null;

  @Column("varchar", {
    name: "image_location_d",
    nullable: true,
    comment: "该动作提供的图片d经纬度坐标",
    length: 255,
  })
  imageLocationD: string | null;

  @Column("varchar", {
    name: "action_details_a",
    nullable: true,
    comment: "该动作文字细节描述a（如隔离区距离数字）",
    length: 255,
  })
  actionDetailsA: string | null;

  @Column("varchar", {
    name: "action_details_b",
    nullable: true,
    comment: "该动作文字细节描述b（如隔离区距离数字）",
    length: 255,
  })
  actionDetailsB: string | null;
}
