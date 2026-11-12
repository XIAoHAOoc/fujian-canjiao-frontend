import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("scjx_group", { schema: "fujiancanjiao" })
export class ScjxGroup {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "group_name",
    nullable: true,
    comment: "组别名称",
    length: 64,
  })
  groupName: string | null;

  @Column("tinyint", {
    name: "special",
    nullable: true,
    comment: "特殊组：1 ； 普通组：0",
    width: 1,
  })
  special: boolean | null;
}
