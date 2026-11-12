import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("scjx_duty", { schema: "fujiancanjiao" })
export class ScjxDuty {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "duty_name",
    nullable: true,
    comment: "职责名称",
    length: 43,
  })
  dutyName: string | null;

  @Column("varchar", {
    name: "duty_content",
    nullable: true,
    comment: "职责内容",
    length: 255,
  })
  dutyContent: string | null;

  @Column("tinyint", {
    name: "duty_type",
    nullable: true,
    comment: "职责类型（0:实操人员的职责；1：教学人员）",
    width: 1,
  })
  dutyType: boolean | null;

  @Column("int", { name: "duty_level", nullable: true, comment: "职责等级" })
  dutyLevel: number | null;
}
