import { Column, Entity } from "typeorm";

@Entity("scjx_notification_frist", { schema: "fujiancanjiao" })
export class ScjxNotificationFrist {
  @Column("int", { primary: true, name: "frist_id", comment: "初次上报id" })
  fristId: number;

  @Column("int", {
    name: "report_id",
    nullable: true,
    comment: "信息报告与通报id",
  })
  reportId: number | null;

  @Column("varchar", {
    name: "unit",
    nullable: true,
    comment:
      "初次上报-上报单位（多选，可选项：园区应急中心/区域应急中心/区域环保部门/上一级领导部门\r\n）",
    length: 255,
  })
  unit: string | null;

  @Column("varchar", {
    name: "report_time",
    nullable: true,
    comment: "初次上报-发生时间",
    length: 255,
  })
  reportTime: string | null;

  @Column("varchar", {
    name: "place",
    nullable: true,
    comment: "初次上报-地点",
    length: 255,
  })
  place: string | null;

  @Column("varchar", {
    name: "cause",
    nullable: true,
    comment: "初次上报-事件起因",
    length: 255,
  })
  cause: string | null;

  @Column("varchar", {
    name: "dead",
    nullable: true,
    comment: "初次上报-人员伤亡情况",
    length: 255,
  })
  dead: string | null;

  @Column("varchar", {
    name: "report_range",
    nullable: true,
    comment: "初次上报-事件影响范围",
    length: 255,
  })
  reportRange: string | null;

  @Column("varchar", {
    name: "report",
    nullable: true,
    comment: "初次上报-报告单位",
    length: 255,
  })
  report: string | null;

  @Column("varchar", {
    name: "phone",
    nullable: true,
    comment: "初次上报-联系方式",
    length: 255,
  })
  phone: string | null;
}
