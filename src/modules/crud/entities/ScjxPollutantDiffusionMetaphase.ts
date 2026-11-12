import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("scjx_pollutant_diffusion_metaphase", { schema: "fujiancanjiao" })
export class ScjxPollutantDiffusionMetaphase {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("int", {
    name: "pollutant_id",
    nullable: true,
    comment: "scjx_pollutant_diffusion表的主键",
  })
  pollutantId: number | null;

  @Column("varchar", {
    name: "model",
    nullable: true,
    comment: "模型 大气||水",
    length: 64,
  })
  model: string | null;

  @Column("varchar", {
    name: "model_attribute",
    nullable: true,
    comment: "模型属性",
    length: 16,
  })
  modelAttribute: string | null;

  @Column("text", {
    name: "model_parameter",
    nullable: true,
    comment: "模型参数",
  })
  modelParameter: string | null;

  @Column("text", { name: "model_result", nullable: true, comment: "模型结果" })
  modelResult: string | null;

  @Column("text", {
    name: "water_pollution_areas",
    nullable: true,
    comment: "消防水污染区域",
  })
  waterPollutionAreas: string | null;

  @Column("varchar", {
    name: "pollution_degree",
    nullable: true,
    comment: "周边污染程度",
    length: 255,
  })
  pollutionDegree: string | null;

  @Column("varchar", {
    name: "file_url",
    nullable: true,
    comment: "文件路径",
    length: 128,
  })
  fileUrl: string | null;
}
