import { Column, Entity } from "typeorm";

@Entity("scjx_notification_continue", { schema: "fujiancanjiao" })
export class ScjxNotificationContinue {
  @Column("int", { primary: true, name: "continue_id", comment: "事件续报id" })
  continueId: number;

  @Column("int", {
    name: "report_id",
    nullable: true,
    comment: "信息报告与通报id",
  })
  reportId: number | null;

  @Column("varchar", {
    name: "continue_unit",
    nullable: true,
    comment:
      "事件续报-上报单位(多选，可选项：园区应急中心/区域应急中心/区域环保部门/上一级领导部门)",
    length: 255,
  })
  continueUnit: string | null;

  @Column("varchar", {
    name: "continue_result",
    nullable: true,
    comment: "事件续报-处置结果",
    length: 255,
  })
  continueResult: string | null;
}
