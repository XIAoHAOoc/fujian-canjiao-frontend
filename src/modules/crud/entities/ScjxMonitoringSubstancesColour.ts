import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("scjx_monitoring_substances_colour", { schema: "fujiancanjiao" })
export class ScjxMonitoringSubstancesColour {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "characteristic",
    nullable: true,
    comment: "颜色",
    length: 64,
  })
  characteristic: string | null;

  @Column("varchar", {
    name: "conforming_substance",
    nullable: true,
    comment: "符合物质",
    length: 255,
  })
  conformingSubstance: string | null;
}
