import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("yjfz_event_report_survey", { schema: "fujiancanjiao" })
export class YjfzEventReportSurvey {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "overview",
    nullable: true,
    comment: "事故企业概况",
    length: 255,
  })
  overview: string | null;

  @Column("varchar", {
    name: "passed",
    nullable: true,
    comment: "事件经过",
    length: 255,
  })
  passed: string | null;

  @Column("varchar", {
    name: "lost",
    nullable: true,
    comment: "经济损失",
    length: 255,
  })
  lost: string | null;

  @Column("varchar", {
    name: "impacted",
    nullable: true,
    comment: "环境影响情况",
    length: 255,
  })
  impacted: string | null;

  @Column("varchar", {
    name: "disposition",
    nullable: true,
    comment: "现场处置情况",
    length: 255,
  })
  disposition: string | null;

  @Column("varchar", {
    name: "disclosure",
    nullable: true,
    comment: "信息公开情况",
    length: 255,
  })
  disclosure: string | null;

  @Column("varchar", {
    name: "safeguard",
    nullable: true,
    comment: "饮水保障情况",
    length: 255,
  })
  safeguard: string | null;

  @Column("varchar", {
    name: "cause",
    nullable: true,
    comment: "事件发生原因",
    length: 255,
  })
  cause: string | null;

  @Column("varchar", {
    name: "liability",
    nullable: true,
    comment: "责任认定",
    length: 255,
  })
  liability: string | null;

  @Column("varchar", {
    name: "suggestion",
    nullable: true,
    comment: "防范和整改措施建议",
    length: 255,
  })
  suggestion: string | null;
}
