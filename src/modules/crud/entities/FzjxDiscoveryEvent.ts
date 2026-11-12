import { Column, Entity } from "typeorm";

@Entity("fzjx_discovery_event", { schema: "fujiancanjiao" })
export class FzjxDiscoveryEvent {
  @Column("int", { primary: true, name: "event_id", comment: "事件id" })
  eventId: number;

  @Column("varchar", {
    name: "event_image",
    nullable: true,
    comment: "发现事故_效果动态图",
    length: 255,
  })
  eventImage: string | null;

  @Column("varchar", {
    name: "event_location",
    nullable: true,
    comment: "发现事故_效果动态图经纬度坐标",
    length: 255,
  })
  eventLocation: string | null;

  @Column("varchar", {
    name: "event_details",
    nullable: true,
    comment: "事故状态内容",
    length: 255,
  })
  eventDetails: string | null;

  @Column("varchar", {
    name: "details_image_a",
    nullable: true,
    comment: "事故状态图片a",
    length: 255,
  })
  detailsImageA: string | null;

  @Column("varchar", {
    name: "details_image_b",
    nullable: true,
    comment: "事故状态图片b",
    length: 255,
  })
  detailsImageB: string | null;

  @Column("varchar", {
    name: "state_details",
    nullable: true,
    comment: "发现状态内容",
    length: 255,
  })
  stateDetails: string | null;

  @Column("varchar", {
    name: "state_image_a",
    nullable: true,
    comment: "发现状态的现场图片",
    length: 255,
  })
  stateImageA: string | null;

  @Column("varchar", {
    name: "state_image_b",
    nullable: true,
    comment: "发现状态的装备图片",
    length: 255,
  })
  stateImageB: string | null;

  @Column("varchar", {
    name: "report_details",
    nullable: true,
    comment: "上报动作内容",
    length: 255,
  })
  reportDetails: string | null;

  @Column("varchar", {
    name: "report_image_a",
    nullable: true,
    comment: "上报动作的汇报图片",
    length: 255,
  })
  reportImageA: string | null;

  @Column("varchar", {
    name: "report_image_b",
    nullable: true,
    comment: "上报动作的额外图片",
    length: 255,
  })
  reportImageB: string | null;
}
