import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("yjzy_move_device", { schema: "fujiancanjiao" })
export class YjzyMoveDevice {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", { name: "name", comment: "设备名称", length: 255 })
  name: string;

  @Column("varchar", { name: "move_mode", comment: "移动方式", length: 255 })
  moveMode: string;

  @Column("varchar", {
    name: "type",
    nullable: true,
    comment: "设备类型",
    length: 255,
  })
  type: string | null;

  @Column("varchar", {
    name: "brand",
    nullable: true,
    comment: "品牌",
    length: 255,
  })
  brand: string | null;

  @Column("varchar", {
    name: "model",
    nullable: true,
    comment: "型号",
    length: 255,
  })
  model: string | null;

  @Column("varchar", {
    name: "monitoring_substance",
    comment: "监测物质",
    length: 255,
  })
  monitoringSubstance: string;
}
