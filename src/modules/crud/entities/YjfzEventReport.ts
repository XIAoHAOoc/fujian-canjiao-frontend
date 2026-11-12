import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("yjfz_event_report", { schema: "fujiancanjiao" })
export class YjfzEventReport {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "name",
    nullable: true,
    comment: "事故名称",
    length: 255,
  })
  name: string | null;

  @Column("datetime", {
    name: "event_time",
    nullable: true,
    comment: "事故时间",
  })
  eventTime: Date | null;

  @Column("tinyint", {
    name: "scene",
    nullable: true,
    comment: "现场调查信息表",
    width: 1,
  })
  scene: boolean | null;

  @Column("tinyint", {
    name: "monitoring",
    nullable: true,
    comment: "监测快报",
    width: 1,
  })
  monitoring: boolean | null;

  @Column("tinyint", {
    name: "event",
    nullable: true,
    comment: "应急事件报告",
    width: 1,
  })
  event: boolean | null;

  @Column("tinyint", {
    name: "survey",
    nullable: true,
    comment: "事故调查报告",
    width: 1,
  })
  survey: boolean | null;

  @Column("int", { name: "type_id", nullable: true, comment: "事件类型" })
  typeId: number | null;

  @Column("int", { name: "features_id", nullable: true, comment: "事件特征" })
  featuresId: number | null;
}
