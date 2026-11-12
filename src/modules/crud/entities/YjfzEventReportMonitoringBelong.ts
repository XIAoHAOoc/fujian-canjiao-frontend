import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("yjfz_event_report_monitoring_belong", { schema: "fujiancanjiao" })
export class YjfzEventReportMonitoringBelong {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("int", {
    name: "monitoring_id",
    nullable: true,
    comment: "应急监测表ID",
  })
  monitoringId: number | null;

  @Column("varchar", {
    name: "name",
    nullable: true,
    comment: "点位名称",
    length: 64,
  })
  name: string | null;

  @Column("varchar", {
    name: "lon_lat",
    nullable: true,
    comment: "坐标（经纬度）",
    length: 64,
  })
  lonLat: string | null;

  @Column("datetime", { name: "time", nullable: true, comment: "监测时间" })
  time: Date | null;

  @Column("varchar", {
    name: "a_items",
    nullable: true,
    comment: "监测项目及结果",
    length: 255,
  })
  aItems: string | null;

  @Column("varchar", {
    name: "a_standard",
    nullable: true,
    comment: "标准限值",
    length: 255,
  })
  aStandard: string | null;

  @Column("varchar", {
    name: "a_appraise",
    nullable: true,
    comment: "评价",
    length: 255,
  })
  aAppraise: string | null;

  @Column("varchar", {
    name: "b_items",
    nullable: true,
    comment: "监测项目及结果",
    length: 255,
  })
  bItems: string | null;

  @Column("varchar", {
    name: "b_standard",
    nullable: true,
    comment: "标准限值",
    length: 255,
  })
  bStandard: string | null;

  @Column("varchar", {
    name: "b_appraise",
    nullable: true,
    comment: "评价",
    length: 255,
  })
  bAppraise: string | null;

  @Column("varchar", {
    name: "c_items",
    nullable: true,
    comment: "监测项目及结果",
    length: 255,
  })
  cItems: string | null;

  @Column("varchar", {
    name: "c_standard",
    nullable: true,
    comment: "标准限值",
    length: 255,
  })
  cStandard: string | null;

  @Column("varchar", {
    name: "c_appraise",
    nullable: true,
    comment: "评价",
    length: 255,
  })
  cAppraise: string | null;

  @Column("varchar", {
    name: "d_items",
    nullable: true,
    comment: "监测项目及结果",
    length: 255,
  })
  dItems: string | null;

  @Column("varchar", {
    name: "d_standard",
    nullable: true,
    comment: "标准限值",
    length: 255,
  })
  dStandard: string | null;

  @Column("varchar", {
    name: "d_appraise",
    nullable: true,
    comment: "评价",
    length: 255,
  })
  dAppraise: string | null;
}
