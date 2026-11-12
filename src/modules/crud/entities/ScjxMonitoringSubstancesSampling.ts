import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("scjx_monitoring_substances_sampling", { schema: "fujiancanjiao" })
export class ScjxMonitoringSubstancesSampling {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "monitoring_way",
    nullable: true,
    comment: "监测项目",
    length: 32,
  })
  monitoringWay: string | null;

  @Column("varchar", {
    name: "sampling_container",
    nullable: true,
    comment: "采样容器",
    length: 32,
  })
  samplingContainer: string | null;
}
