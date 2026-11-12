import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("sphs_monitoring", { schema: "fujiancanjiao" })
export class SphsMonitoring {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "monitoring_point",
    nullable: true,
    comment: "监测点名称",
    length: 255,
  })
  monitoringPoint: string | null;

  @Column("datetime", {
    name: "monitoring_time",
    nullable: true,
    comment: "监测时间",
  })
  monitoringTime: Date | null;

  @Column("varchar", {
    name: "monitoring_items",
    nullable: true,
    comment: "监测项目",
    length: 255,
  })
  monitoringItems: string | null;

  @Column("varchar", {
    name: "concentration",
    nullable: true,
    comment: "检测浓度",
    length: 16,
  })
  concentration: string | null;

  @Column("varchar", {
    name: "reference_limit",
    nullable: true,
    comment: "参考限量",
    length: 16,
  })
  referenceLimit: string | null;

  @Column("varchar", {
    name: "equipment_name",
    nullable: true,
    comment: "监测设备名称",
    length: 255,
  })
  equipmentName: string | null;

  @Column("varchar", {
    name: "data_source",
    nullable: true,
    comment: "数据来源",
    length: 255,
  })
  dataSource: string | null;

  @Column("varchar", {
    name: "detection_person",
    nullable: true,
    comment: "检测人",
    length: 255,
  })
  detectionPerson: string | null;

  @Column("datetime", {
    name: "analysis_time",
    nullable: true,
    comment: "分析时间",
  })
  analysisTime: Date | null;

  @Column("varchar", {
    name: "level",
    nullable: true,
    comment: "预警等级",
    length: 255,
  })
  level: string | null;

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
}
