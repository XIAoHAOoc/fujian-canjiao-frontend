import { Column, Entity } from "typeorm";

@Entity("fzjx_emergency_monitoring", { schema: "fujiancanjiao" })
export class FzjxEmergencyMonitoring {
  @Column("int", { primary: true, name: "event_id", comment: "事件id" })
  eventId: number;

  @Column("varchar", {
    name: "monitor_image",
    nullable: true,
    comment: "应急监测_效果动态图",
    length: 255,
  })
  monitorImage: string | null;

  @Column("varchar", {
    name: "monitor_location",
    nullable: true,
    comment: "应急监测_效果动态图经纬度",
    length: 255,
  })
  monitorLocation: string | null;

  @Column("varchar", {
    name: "monitor_scope_image",
    nullable: true,
    comment: "应急监测_范围图片",
    length: 255,
  })
  monitorScopeImage: string | null;

  @Column("varchar", {
    name: "placement_details",
    nullable: true,
    comment: "点位布设内容",
    length: 255,
  })
  placementDetails: string | null;

  @Column("varchar", {
    name: "placement_image",
    nullable: true,
    comment: "点位布设位置图片",
    length: 255,
  })
  placementImage: string | null;

  @Column("varchar", {
    name: "device_details",
    nullable: true,
    comment: "调用设备内容",
    length: 255,
  })
  deviceDetails: string | null;

  @Column("varchar", {
    name: "device_image",
    nullable: true,
    comment: "调用设备图片",
    length: 255,
  })
  deviceImage: string | null;

  @Column("varchar", {
    name: "carry_details",
    nullable: true,
    comment: "开展监测内容",
    length: 255,
  })
  carryDetails: string | null;

  @Column("varchar", {
    name: "carry_image",
    nullable: true,
    comment: "开展监测图片",
    length: 255,
  })
  carryImage: string | null;
}
