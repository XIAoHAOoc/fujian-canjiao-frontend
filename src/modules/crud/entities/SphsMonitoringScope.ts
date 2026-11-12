import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("sphs_monitoring_scope", { schema: "fujiancanjiao" })
export class SphsMonitoringScope {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "monitoring_items",
    comment: "监测项目",
    length: 64,
  })
  monitoringItems: string;

  @Column("decimal", {
    name: "anomaly",
    nullable: true,
    comment: "异常",
    precision: 10,
    scale: 5,
  })
  anomaly: string | null;

  @Column("decimal", {
    name: "attention",
    nullable: true,
    comment: "注意",
    precision: 10,
    scale: 5,
  })
  attention: string | null;

  @Column("decimal", {
    name: "warning",
    nullable: true,
    comment: "警告",
    precision: 10,
    scale: 5,
  })
  warning: string | null;

  @Column("decimal", {
    name: "high_risk",
    nullable: true,
    comment: "高报",
    precision: 10,
    scale: 5,
  })
  highRisk: string | null;
}
