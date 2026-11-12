import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("scjx_monitoring_substances", { schema: "fujiancanjiao" })
export class ScjxMonitoringSubstances {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "pollutant_name",
    nullable: true,
    comment: "污染物名称",
    length: 64,
  })
  pollutantName: string | null;

  @Column("varchar", {
    name: "cas",
    nullable: true,
    comment: "CAS",
    length: 32,
  })
  cas: string | null;

  @Column("varchar", {
    name: "monitoring_project",
    nullable: true,
    comment: "监测对象",
    length: 64,
  })
  monitoringProject: string | null;
}
