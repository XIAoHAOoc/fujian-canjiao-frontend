import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("scjx_pollutant_dispose", { schema: "fujiancanjiao" })
export class ScjxPollutantDispose {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("int", {
    name: "pollutant_id",
    nullable: true,
    comment: "scjx_pollutant_diffusion表的主键",
  })
  pollutantId: number | null;

  @Column("text", { name: "evacuate", nullable: true, comment: "疏散建议" })
  evacuate: string | null;

  @Column("text", { name: "monitoring", nullable: true, comment: "监测建议" })
  monitoring: string | null;

  @Column("text", { name: "disposal", nullable: true, comment: "处置建议" })
  disposal: string | null;

  @Column("varchar", { name: "period", comment: "当前时期", length: 16 })
  period: string;
}
