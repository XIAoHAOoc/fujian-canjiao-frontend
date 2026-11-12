import { Column, Entity } from "typeorm";

@Entity("scene", { schema: "fujiancanjiao" })
export class Scene {
  @Column("int", { primary: true, name: "event_id", comment: "事件id" })
  eventId: number;

  @Column("varchar", {
    name: "event_name",
    nullable: true,
    comment: "情景模拟名称",
    length: 1024,
  })
  eventName: string | null;

  @Column("varchar", {
    name: "find",
    nullable: true,
    comment: "发现事故_幕布数据",
    length: 1024,
  })
  find: string | null;

  @Column("varchar", {
    name: "control",
    nullable: true,
    comment: "控制源头_幕布数据",
    length: 1024,
  })
  control: string | null;

  @Column("varchar", {
    name: "response",
    nullable: true,
    comment: "应急响应_幕布数据",
    length: 1024,
  })
  response: string | null;

  @Column("varchar", {
    name: "evacuation",
    nullable: true,
    comment: "疏散撤离_幕布数据",
    length: 1024,
  })
  evacuation: string | null;

  @Column("varchar", {
    name: "site",
    nullable: true,
    comment: "现场处置_幕布数据",
    length: 1024,
  })
  site: string | null;

  @Column("varchar", {
    name: "emergency",
    nullable: true,
    comment: "应急监测_幕布数据",
    length: 1024,
  })
  emergency: string | null;

  @Column("varchar", {
    name: "map",
    nullable: true,
    comment: "地图",
    length: 255,
  })
  map: string | null;
}
