import { Column, Entity } from "typeorm";

@Entity("scjx_notification_final", { schema: "fujiancanjiao" })
export class ScjxNotificationFinal {
  @Column("int", { primary: true, name: "final_id", comment: "事件终报id" })
  finalId: number;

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
      "事件终报-上报单位（多选，可选项：园区应急中心/区域应急中心/区域环保部门/上一级领导部门\r\n）",
    length: 255,
  })
  unit: string | null;

  @Column("varchar", {
    name: "result",
    nullable: true,
    comment: "事件终报-处置结果",
    length: 255,
  })
  result: string | null;

  @Column("varchar", {
    name: "loss",
    nullable: true,
    comment: "事件终报-造成损失",
    length: 255,
  })
  loss: string | null;

  @Column("varchar", {
    name: "society",
    nullable: true,
    comment: "事件终报-社会影响",
    length: 255,
  })
  society: string | null;

  @Column("varchar", {
    name: "level",
    nullable: true,
    comment: "事件终报-事件等级（单选，可选项：I级、Ⅱ级、Ⅲ级、Ⅳ级\r\n）",
    length: 255,
  })
  level: string | null;

  @Column("varchar", {
    name: "problem",
    nullable: true,
    comment: "事件终报-遗留问题",
    length: 255,
  })
  problem: string | null;

  @Column("varchar", {
    name: "duty",
    nullable: true,
    comment: "事件终报-责任追究",
    length: 255,
  })
  duty: string | null;

  @Column("varchar", {
    name: "report",
    nullable: true,
    comment: "事件终报-报告单位",
    length: 255,
  })
  report: string | null;

  @Column("varchar", {
    name: "phone",
    nullable: true,
    comment: "事件终报-联系方式",
    length: 255,
  })
  phone: string | null;

  @Column("varchar", {
    name: "remark",
    nullable: true,
    comment: "事件终报-备注",
    length: 255,
  })
  remark: string | null;
}
