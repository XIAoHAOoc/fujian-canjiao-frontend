import { Column, Entity } from "typeorm";

@Entity("scjx_notification_inform", { schema: "fujiancanjiao" })
export class ScjxNotificationInform {
  @Column("int", { primary: true, name: "infrom_id", comment: "内部通知id" })
  infromId: number;

  @Column("int", {
    name: "report_id",
    nullable: true,
    comment: "信息报告与通报id",
  })
  reportId: number | null;

  @Column("varchar", {
    name: "time",
    nullable: true,
    comment: "内部通知-发生时间",
    length: 255,
  })
  time: string | null;

  @Column("varchar", {
    name: "place",
    nullable: true,
    comment: "内部通知-地点",
    length: 255,
  })
  place: string | null;

  @Column("varchar", {
    name: "material",
    nullable: true,
    comment: "内部通知-涉及物质",
    length: 255,
  })
  material: string | null;

  @Column("varchar", {
    name: "remark",
    nullable: true,
    comment: "内部通知-备注",
    length: 255,
  })
  remark: string | null;
}
