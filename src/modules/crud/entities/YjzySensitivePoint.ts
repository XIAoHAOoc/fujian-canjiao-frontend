import { Column, Entity, Index, PrimaryGeneratedColumn } from "typeorm";

@Index("sensitive_unique", ["name"], { unique: true })
@Entity("yjzy_sensitive_point", { schema: "fujiancanjiao" })
export class YjzySensitivePoint {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "name",
    unique: true,
    comment: "敏感点名称",
    length: 255,
  })
  name: string;

  @Column("varchar", {
    name: "address",
    nullable: true,
    comment: "敏感点地址",
    length: 255,
  })
  address: string | null;

  @Column("varchar", {
    name: "type",
    nullable: true,
    comment: "敏感点类型",
    length: 255,
  })
  type: string | null;

  @Column("varchar", {
    name: "level",
    nullable: true,
    comment: "敏感级别",
    length: 255,
  })
  level: string | null;

  @Column("varchar", {
    name: "emphasis",
    nullable: true,
    comment: "重点关注物质",
    length: 255,
  })
  emphasis: string | null;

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
    comment: "联系电话",
    length: 255,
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
    comment: "路径",
    length: 128,
  })
  fileUrl: string | null;
}
