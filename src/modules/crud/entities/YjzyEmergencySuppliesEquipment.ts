import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { YjzyEmergenciesWarehouse } from "./YjzyEmergenciesWarehouse";

@Entity("yjzy_emergency_supplies_equipment", { schema: "fujiancanjiao" })
export class YjzyEmergencySuppliesEquipment {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "name",
    comment: "物资名称",
    length: 128,
  })
  name: string;

  @Column("varchar", {
    name: "classification",
    nullable: true,
    comment: "分类",
    length: 32,
  })
  classification: string | null;

  @Column("int", { name: "store_num", comment: "储备数量" })
  storeNum: number;

  @Column("varchar", {
    name: "store_unit",
    nullable: true,
    comment: "储备单位",
    length: 16,
  })
  storeUnit: string | null;

  @Column("varchar", {
    name: "specification",
    nullable: true,
    comment: "规格",
    length: 32,
  })
  specification: string | null;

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

  @Column("varchar", { name: "contact", comment: "联系人", length: 32 })
  contact: string;

  @Column("varchar", { name: "phone", comment: "联系电话", length: 16 })
  phone: string;

  @Column("int", {
    name: "emergency_warehouse_id",
    nullable: true,
    comment: "所属应急仓库",
  })
  emergencyWarehouseId: number | null;

  @ManyToOne(() => YjzyEmergenciesWarehouse, (yjzyEmergenciesWarehouse) => yjzyEmergenciesWarehouse.YjzyEmergencySuppliesEquipments, {
    createForeignKeyConstraints: false
  })
  @JoinColumn([{ name: "emergency_warehouse_id", referencedColumnName: "id" }])
  warehouse: YjzyEmergenciesWarehouse;
}
