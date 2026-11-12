import { Column, Entity } from "typeorm";

@Entity("scjx_monitoring_warning", { schema: "fujiancanjiao" })
export class ScjxMonitoringWarning {
  @Column("int", { primary: true, name: "warning_id", comment: "监控预警id" })
  warningId: number;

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
    comment: "事件详情（警情发布内容)",
    length: 1024,
  })
  eventDetails: string | null;

  @Column("varchar", {
    name: "alarm_description",
    nullable: true,
    comment: "警情描述\r\n",
    length: 255,
  })
  alarmDescription: string | null;

  @Column("varchar", {
    name: "warning_level",
    nullable: true,
    comment: "预警级别",
    length: 255,
  })
  warningLevel: string | null;

  @Column("varchar", {
    name: "level_analysis",
    nullable: true,
    comment: "预警级别的解析",
    length: 1024,
  })
  levelAnalysis: string | null;

  @Column("varchar", {
    name: "warning_upgrade",
    nullable: true,
    comment: "预警升级",
    length: 255,
  })
  warningUpgrade: string | null;

  @Column("varchar", {
    name: "warning_downgrade",
    nullable: true,
    comment: "预警降级",
    length: 255,
  })
  warningDowngrade: string | null;

  @Column("varchar", {
    name: "warning_unchanged",
    nullable: true,
    comment: "预警不变",
    length: 255,
  })
  warningUnchanged: string | null;

  @Column("varchar", {
    name: "cancellation_analysis",
    nullable: true,
    comment: "预警解除的解析",
    length: 1024,
  })
  cancellationAnalysis: string | null;

  @Column("varchar", {
    name: "condition_release",
    nullable: true,
    comment: "预警解除条件",
    length: 1024,
  })
  conditionRelease: string | null;
}
