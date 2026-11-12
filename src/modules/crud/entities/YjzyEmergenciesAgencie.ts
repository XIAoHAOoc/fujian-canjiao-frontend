import { Column, Entity, Index, PrimaryGeneratedColumn } from "typeorm";

@Index("agencie_unique", ["name"], { unique: true })
@Entity("yjzy_emergencies_agencie", { schema: "fujiancanjiao" })
export class YjzyEmergenciesAgencie {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "name",
    unique: true,
    comment: "机构名称",
    length: 64,
  })
  name: string;

  @Column("varchar", { name: "type", comment: "机构类型", length: 64 })
  type: string;

  @Column("varchar", {
    name: "address",
    nullable: true,
    comment: "机构地址",
    length: 255,
  })
  address: string | null;

  @Column("varchar", { name: "contact", comment: "联系人", length: 64 })
  contact: string;

  @Column("varchar", { name: "phone", comment: "联系电话", length: 20 })
  phone: string;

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
}
