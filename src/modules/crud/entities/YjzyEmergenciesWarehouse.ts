import { Column, Entity, Index, OneToMany, PrimaryGeneratedColumn } from "typeorm";
import { YjzyEmergencySuppliesEquipment } from "./YjzyEmergencySuppliesEquipment";

@Index("warehouse_unique", ["name"], { unique: true })
@Entity("yjzy_emergencies_warehouse", { schema: "fujiancanjiao" })
export class YjzyEmergenciesWarehouse {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "name",
    unique: true,
    comment: "物资库名称",
    length: 128,
  })
  name: string;

  @Column("varchar", {
    name: "type",
    nullable: true,
    comment: "类型",
    length: 32,
  })
  type: string | null;

  @Column("int", { name: "materials_num", nullable: true, comment: "物资数量" })
  materialsNum: number | null;

  @Column("varchar", {
    name: "description",
    nullable: true,
    comment: "描述",
    length: 255,
  })
  description: string | null;

  @Column("varchar", {
    name: "warehouse_address",
    comment: "物资库地址",
    length: 64,
  })
  warehouseAddress: string;

  @Column("varchar", { name: "contact", comment: "联系人", length: 32 })
  contact: string;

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

  @OneToMany(() => YjzyEmergencySuppliesEquipment, (yjzyEmergencySuppliesEquipment) => yjzyEmergencySuppliesEquipment.warehouse)
  YjzyEmergencySuppliesEquipments: YjzyEmergencySuppliesEquipment[];
}
