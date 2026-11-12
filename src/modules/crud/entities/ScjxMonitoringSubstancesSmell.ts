import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("scjx_monitoring_substances_smell", { schema: "fujiancanjiao" })
export class ScjxMonitoringSubstancesSmell {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "characteristic",
    nullable: true,
    comment: "特征",
    length: 32,
  })
  characteristic: string | null;

  @Column("varchar", {
    name: "conforming_substance",
    nullable: true,
    comment: "可能物质",
    length: 64,
  })
  conformingSubstance: string | null;
}
