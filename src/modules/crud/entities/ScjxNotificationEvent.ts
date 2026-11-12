import { Column, Entity } from "typeorm";

@Entity("scjx_notification_event", { schema: "fujiancanjiao" })
export class ScjxNotificationEvent {
  @Column("int", {
    primary: true,
    name: "report_id",
    comment: "信息报告与通报id",
  })
  reportId: number;

  @Column("varchar", {
    name: "scene_object",
    nullable: true,
    comment: "情景对象",
    length: 255,
  })
  sceneObject: string | null;

  @Column("varchar", {
    name: "event_name",
    nullable: true,
    comment: "事件名称",
    length: 255,
  })
  eventName: string | null;

  @Column("varchar", {
    name: "event_details",
    nullable: true,
    comment: "事件详情",
    length: 1024,
  })
  eventDetails: string | null;
}
