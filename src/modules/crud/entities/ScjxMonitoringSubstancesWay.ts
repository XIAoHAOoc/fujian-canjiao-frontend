import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("scjx_monitoring_substances_way", { schema: "fujiancanjiao" })
export class ScjxMonitoringSubstancesWay {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "monitoring_project",
    nullable: true,
    comment: "监测项目",
    length: 64,
  })
  monitoringProject: string | null;

  @Column("varchar", {
    name: "monitoring_way",
    nullable: true,
    comment: "监测方法",
    length: 64,
  })
  monitoringWay: string | null;
}
