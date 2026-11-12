import { Column, Entity, Index, OneToMany, PrimaryGeneratedColumn } from "typeorm";
import { YjzyExpert } from "./YjzyExpert";

@Index("org_unique", ["name"], { unique: true })
@Entity("yjzy_expert_resources", { schema: "fujiancanjiao" })
export class YjzyExpertResources {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "name",
    unique: true,
    comment: "单位名称",
    length: 128,
  })
  name: string;

  @Column("varchar", { name: "describe", comment: "详情描述", length: 255 })
  describe: string;

  @Column("varchar", {
    name: "address",
    nullable: true,
    comment: "单位地址",
    length: 128,
  })
  address: string | null;

  @Column("varchar", {
    name: "contact",
    nullable: true,
    comment: "联系人",
    length: 32,
  })
  contact: string | null;

  @Column("varchar", {
    name: "phone",
    nullable: true,
    comment: "联系电话",
    length: 16,
  })
  phone: string | null;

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
    length: 128,
  })
  fileUrl: string | null;

  
  @OneToMany(() => YjzyExpert, (yjzyExpert) => yjzyExpert.resources)
  YjzyExperts: YjzyExpert[];
}
