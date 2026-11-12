import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("yjfz_monitoring_dots_frequency", { schema: "fujiancanjiao" })
export class YjfzMonitoringDotsFrequency {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("int", { name: "event_id", comment: "事件ID" })
  eventId: number;

  @Column("varchar", {
    name: "nature",
    nullable: true,
    comment: "污染物类型及性质",
    length: 2047,
  })
  nature: string | null;

  @Column("varchar", {
    name: "treatment",
    nullable: true,
    comment: "现场污染处理情况",
    length: 2047,
  })
  treatment: string | null;

  @Column("varchar", {
    name: "point",
    nullable: true,
    comment: "周边敏感点情况",
    length: 2047,
  })
  point: string | null;

  @Column("varchar", {
    name: "degree",
    nullable: true,
    comment: "污染程度研判",
    length: 2047,
  })
  degree: string | null;

  @Column("varchar", {
    name: "situation",
    nullable: true,
    comment: "事故态势研判",
    length: 2047,
  })
  situation: string | null;

  @Column("int", { name: "stage", comment: "事故阶段" })
  stage: number;

  @Column("tinyint", {
    name: "air",
    nullable: true,
    comment: "大气环境监测",
    width: 1,
  })
  air: boolean | null;

  @Column("varchar", {
    name: "air_frequency",
    nullable: true,
    comment: "大气监测频率",
    length: 32,
  })
  airFrequency: string | null;

  @Column("tinyint", {
    name: "water",
    nullable: true,
    comment: "水环境监测",
    width: 1,
  })
  water: boolean | null;

  @Column("varchar", {
    name: "water_frequency",
    nullable: true,
    comment: "水监测频率",
    length: 32,
  })
  waterFrequency: string | null;
}
