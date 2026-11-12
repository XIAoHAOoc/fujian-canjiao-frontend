import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("yjfz_event_report_scene", { schema: "fujiancanjiao" })
export class YjfzEventReportScene {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "organization",
    nullable: true,
    comment: "单位",
    length: 128,
  })
  organization: string | null;

  @Column("varchar", {
    name: "location",
    nullable: true,
    comment: "突发环境事件地点",
    length: 128,
  })
  location: string | null;

  @Column("decimal", {
    name: "lon",
    nullable: true,
    comment: "经度",
    precision: 12,
    scale: 8,
  })
  lon: string | null;

  @Column("decimal", {
    name: "lat",
    nullable: true,
    comment: "纬度",
    precision: 12,
    scale: 8,
  })
  lat: string | null;

  @Column("datetime", {
    name: "arrival_time",
    nullable: true,
    comment: "到达时间",
  })
  arrivalTime: Date | null;

  @Column("varchar", {
    name: "wind_direction",
    nullable: true,
    comment: "风向",
    length: 32,
  })
  windDirection: string | null;

  @Column("varchar", {
    name: "wind_speed",
    nullable: true,
    comment: "风速",
    length: 16,
  })
  windSpeed: string | null;

  @Column("varchar", {
    name: "temperature",
    nullable: true,
    comment: "温度",
    length: 16,
  })
  temperature: string | null;

  @Column("varchar", {
    name: "air",
    nullable: true,
    comment: "大气压",
    length: 16,
  })
  air: string | null;

  @Column("varchar", {
    name: "precipitation",
    nullable: true,
    comment: "降水",
    length: 16,
  })
  precipitation: string | null;

  @Column("varchar", {
    name: "flow_direction",
    nullable: true,
    comment: "流向",
    length: 32,
  })
  flowDirection: string | null;

  @Column("varchar", {
    name: "flow_speed",
    nullable: true,
    comment: "流速",
    length: 16,
  })
  flowSpeed: string | null;

  @Column("varchar", {
    name: "measure",
    nullable: true,
    comment: "防护措施",
    length: 128,
  })
  measure: string | null;

  @Column("varchar", {
    name: "investigator",
    nullable: true,
    comment: "调查人",
    length: 64,
  })
  investigator: string | null;

  @Column("varchar", {
    name: "recorder",
    nullable: true,
    comment: "记录人",
    length: 64,
  })
  recorder: string | null;

  @Column("varchar", {
    name: "scope",
    nullable: true,
    comment: "突发环境事件发生时间、起因、受影响环境要素及大致范围",
    length: 255,
  })
  scope: string | null;

  @Column("varchar", {
    name: "amount",
    nullable: true,
    comment: "主要污染物、特性及流失量",
    length: 255,
  })
  amount: string | null;

  @Column("varchar", {
    name: "situation",
    nullable: true,
    comment: "环境敏感点情况",
    length: 255,
  })
  situation: string | null;

  @Column("varchar", {
    name: "contaminants",
    nullable: true,
    comment: "可能的伴生物质、衍生污染物或次生污染物",
    length: 255,
  })
  contaminants: string | null;

  @Column("varchar", {
    name: "results",
    nullable: true,
    comment: "现场初步判别结果（污染物和监测项目)",
    length: 255,
  })
  results: string | null;

  @Column("varchar", {
    name: "other",
    nullable: true,
    comment: "其他相关信息",
    length: 255,
  })
  other: string | null;
}
