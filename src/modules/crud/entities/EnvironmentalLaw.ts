import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("environmental_law", { schema: "fujiancanjiao" })
export class EnvironmentalLaw {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "name",
    nullable: true,
    comment: "标准名称",
    length: 64,
  })
  name: string | null;

  @Column("varchar", {
    name: "standard_num",
    nullable: true,
    comment: "标准号",
    length: 64,
  })
  standardNum: string | null;

  @Column("varchar", {
    name: "standard_category",
    nullable: true,
    comment: "标准类别",
    length: 32,
  })
  standardCategory: string | null;

  @Column("varchar", {
    name: "environment",
    nullable: true,
    comment: "环境对象",
    length: 64,
  })
  environment: string | null;

  @Column("varchar", {
    name: "publishing_unit",
    nullable: true,
    comment: "发布单位",
    length: 128,
  })
  publishingUnit: string | null;

  @Column("datetime", {
    name: "publishing_time",
    nullable: true,
    comment: "发布时间",
  })
  publishingTime: Date | null;

  @Column("varchar", {
    name: "upload_file_url",
    nullable: true,
    comment: "上传附件",
    length: 128,
  })
  uploadFileUrl: string | null;
}
