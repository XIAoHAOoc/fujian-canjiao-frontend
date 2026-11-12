import { Column, Entity } from "typeorm";

@Entity("scjx_notification_information", { schema: "fujiancanjiao" })
export class ScjxNotificationInformation {
  @Column("int", {
    primary: true,
    name: "information_id",
    comment: "接收信息id",
  })
  informationId: number;

  @Column("int", {
    name: "report_id",
    nullable: true,
    comment: "信息报告与通报id",
  })
  reportId: number | null;

  @Column("varchar", {
    name: "time",
    nullable: true,
    comment: "接收信息-发生时间",
    length: 255,
  })
  time: string | null;

  @Column("varchar", {
    name: "place",
    nullable: true,
    comment: "接收信息-地点",
    length: 255,
  })
  place: string | null;

  @Column("varchar", {
    name: "cause",
    nullable: true,
    comment: "接收信息-起因",
    length: 255,
  })
  cause: string | null;

  @Column("varchar", {
    name: "dead",
    nullable: true,
    comment: "接收信息-人员伤亡情况",
    length: 255,
  })
  dead: string | null;

  @Column("varchar", {
    name: "reporter",
    nullable: true,
    comment: "接收信息-报告人",
    length: 255,
  })
  reporter: string | null;

  @Column("varchar", {
    name: "phone",
    nullable: true,
    comment: "接收信息-联系方式",
    length: 255,
  })
  phone: string | null;

  @Column("varchar", {
    name: "remark",
    nullable: true,
    comment: "接收信息-备注",
    length: 255,
  })
  remark: string | null;
}
