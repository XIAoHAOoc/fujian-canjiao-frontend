import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { YjzyCompany } from "./YjzyCompany";

@Entity("yjzy_pollution", { schema: "fujiancanjiao" })
export class YjzyPollution {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "name",
    comment: "污染源名称",
    length: 64,
  })
  name: string;

  @Column("varchar", {
    name: "pollution_type",
    nullable: true,
    comment: "污染源类型",
    length: 64,
  })
  pollutionType: string | null;


  @Column("varchar", {
    name: "substance",
    nullable: true,
    comment: "物质",
    length: 255,
  })
  substance: string | null;

  @Column("varchar", {
    name: "equivalent",
    nullable: true,
    comment: "当量",
    length: 255,
  })
  equivalent: string | null;

  @Column("decimal", {
    name: "lon",
    nullable: true,
    comment: "经度",
    precision: 12,
    scale: 8,
  })
  lon: string | null;

  @Column("decimal", {
    name: "lat",
    nullable: true,
    comment: "纬度",
    precision: 12,
    scale: 8,
  })
  lat: string | null;

  @Column("varchar", {
    name: "file_url",
    nullable: true,
    comment: "文件路径",
    length: 255,
  })
  fileUrl: string | null;

  @Column("int", { name: "company_id", nullable: true, comment: "企业" })
  companyId: number | null;


  @ManyToOne(() => YjzyCompany, (yjzyCompany) => yjzyCompany.yjzyPollutions, {
    createForeignKeyConstraints: false
  })
  @JoinColumn([{ name: "company_id", referencedColumnName: "id" }])
  company: YjzyCompany;
}
