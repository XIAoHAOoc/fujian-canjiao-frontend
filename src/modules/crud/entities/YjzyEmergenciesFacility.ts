import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("yjzy_emergencies_facility", { schema: "fujiancanjiao" })
export class YjzyEmergenciesFacility {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "name",
    comment: "设施名称",
    length: 128,
  })
  name: string;

  @Column("int", { name: "quantity", comment: "数量" })
  quantity: number;

  @Column("varchar", {
    name: "specification",
    nullable: true,
    comment: "规格",
    length: 64,
  })
  specification: string | null;

  @Column("varchar", {
    name: "use",
    nullable: true,
    comment: "用途",
    length: 128,
  })
  use: string | null;

  @Column("datetime", {
    name: "expiration_time",
    nullable: true,
    comment: "报废/过期时间",
  })
  expirationTime: Date | null;

  @Column("varchar", {
    name: "address",
    nullable: true,
    comment: "所在地址",
    length: 128,
  })
  address: string | null;

  @Column("varchar", { name: "contact", comment: "联系人", length: 32 })
  contact: string;

  @Column("varchar", { name: "phone", comment: "联系电话", length: 16 })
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
