import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("emergency_plan", { schema: "fujiancanjiao" })
export class EmergencyPlan {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "plan_level",
    nullable: true,
    comment: "预案级别",
    length: 32,
  })
  planLevel: string | null;

  @Column("varchar", {
    name: "plan_type",
    nullable: true,
    comment: "预案类型",
    length: 32,
  })
  planType: string | null;

  @Column("varchar", {
    name: "name",
    nullable: true,
    comment: "预案名称",
    length: 32,
  })
  name: string | null;

  @Column("varchar", {
    name: "subordinate_unit",
    nullable: true,
    comment: "所属单位",
    length: 64,
  })
  subordinateUnit: string | null;

  @Column("varchar", {
    name: "establishment_unit",
    nullable: true,
    comment: "编制单位",
    length: 64,
  })
  establishmentUnit: string | null;

  @Column("varchar", {
    name: "upload_file_url",
    nullable: true,
    comment: "上传附件的地址",
    length: 128,
  })
  uploadFileUrl: string | null;
}
