import {Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn} from "typeorm";
import {YjzyCompany} from "./YjzyCompany";
import {YjfzDetectionEvent} from "./YjfzDetectionEvent";

@Entity("yjfz_detection_data", { schema: "fujiancanjiao" })
export class YjfzDetectionData {



  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;
  
  @Column("int", {
    name: "emergency_monitoring_id",
    nullable: true,
    comment: "应急监测数据ID",
  })
  emergencyMonitoringId: number | null;

  @Column("varchar", {
    name: "type",
    nullable: true,
    comment: "监测点类型",
    length: 64,
  })
  type: string | null;

  @Column("varchar", {
    name: "name",
    nullable: true,
    comment: "监测点名称",
    length: 64,
  })
  name: string | null;

  @Column("varchar", {
    name: "lon_lat",
    nullable: true,
    comment: "经纬度",
    length: 64,
  })
  lonLat: string | null;

  @Column("datetime", {
    name: "sampling_time",
    nullable: true,
    comment: "现场监测/采样时间",
  })
  samplingTime: Date | null;

  @Column("varchar", {
    name: "items",
    nullable: true,
    comment: "监测项目",
    length: 64,
  })
  items: string | null;

  @Column("varchar", {
    name: "value",
    nullable: true,
    comment: "检测值（单位）",
    length: 64,
  })
  value: string | null;

  @Column("varchar", {
    name: "reference_value",
    nullable: true,
    comment: "参考限量",
    length: 64,
  })
  referenceValue: string | null;

  @Column("varchar", {
    name: "source",
    nullable: true,
    comment: "数据来源",
    length: 64,
  })
  source: string | null;

  @Column("varchar", {
    name: "method",
    nullable: true,
    comment: "检测方法/仪器",
    length: 64,
  })
  method: string | null;

  @Column("varchar", {
    name: "detect_people",
    nullable: true,
    comment: "检测人",
    length: 64,
  })
  detectPeople: string | null;

  @Column("datetime", {
    name: "analyze_time",
    nullable: true,
    comment: "检测时间",
  })
  analyzeTime: Date | null;


  @ManyToOne(() => YjfzDetectionEvent, (yjfzDetectionEvent) => yjfzDetectionEvent.yjfzDetectionDatas, {
    createForeignKeyConstraints: false
  })
  @JoinColumn([{ name: "emergency_monitoring_id", referencedColumnName: "id" }])
  detectionEvent: YjfzDetectionEvent;
}
