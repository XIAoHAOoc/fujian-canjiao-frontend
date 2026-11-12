import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("yjzy_monitoring_equipment", { schema: "fujiancanjiao" })
export class YjzyMonitoringEquipment {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", { name: "name", comment: "设备名称", length: 128 })
  name: string;

  @Column("varchar", {
    name: "type",
    nullable: true,
    comment: "设备类型",
    length: 32,
  })
  type: string | null;

  @Column("varchar", {
    name: "brand",
    nullable: true,
    comment: "品牌",
    length: 32,
  })
  brand: string | null;

  @Column("varchar", {
    name: "model",
    nullable: true,
    comment: "型号",
    length: 32,
  })
  model: string | null;

  @Column("varchar", {
    name: "monitoring_substance",
    comment: "监测物质",
    length: 255,
  })
  monitoringSubstance: string;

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
}
