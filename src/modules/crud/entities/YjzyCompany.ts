import { Column, Entity, Index, OneToMany, PrimaryGeneratedColumn } from "typeorm";
import { YjzyPollution } from "./YjzyPollution";
import { YjzyRisk } from "./YjzyRisk";

@Index("company_unique", ["name"], { unique: true })
@Entity("yjzy_company", { schema: "fujiancanjiao" })
export class YjzyCompany {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "name",
    unique: true,
    comment: "企业名称",
    length: 64,
  })
  name: string;

  @Column("varchar", {
    name: "address",
    nullable: true,
    comment: "地址",
    length: 255,
  })
  address: string | null;

  @Column("varchar", {
    name: "industry",
    nullable: true,
    comment: "行业",
    length: 255,
  })
  industry: string | null;

  @Column("varchar", {
    name: "area",
    nullable: true,
    comment: "面积",
    length: 255,
  })
  area: string | null;

  @Column("varchar", {
    name: "contact",
    nullable: true,
    comment: "联系人",
    length: 255,
  })
  contact: string | null;

  @Column("varchar", {
    name: "phone",
    nullable: true,
    comment: "手机号",
    length: 255,
  })
  phone: string | null;

  @Column("varchar", {
    name: "file_url",
    nullable: true,
    comment: "文件地址",
    length: 255,
  })
  fileUrl: string | null;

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

  @OneToMany(() => YjzyPollution, (yjzyPollution) => yjzyPollution.company)
  yjzyPollutions: YjzyPollution[];

  @OneToMany(() => YjzyRisk, (yjzyRisk) => yjzyRisk.company)
  yjzyRisks: YjzyRisk[];
}
