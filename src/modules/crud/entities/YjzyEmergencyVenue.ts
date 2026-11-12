import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { YjzyEmergenciesWarehouse } from "./YjzyEmergenciesWarehouse";

@Entity("yjzy_emergency_venue", { schema: "fujiancanjiao" })
export class YjzyEmergencyVenue {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", { name: "name", comment: "场所名称", length: 64 })
  name: string;

  @Column("varchar", {
    name: "address",
    nullable: true,
    comment: "场所地址",
    length: 64,
  })
  address: string | null;

  @Column("varchar", {
    name: "capacity",
    nullable: true,
    comment: "容纳人数",
    length: 16,
  })
  capacity: string | null;

  @Column("varchar", {
    name: "supporting_facilities",
    nullable: true,
    comment: "配套设施",
    length: 128,
  })
  supportingFacilities: string | null;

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
