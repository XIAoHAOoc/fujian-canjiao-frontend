import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("all_event_type", { schema: "fujiancanjiao" })
export class YjfzEventType {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "name",
    nullable: true,
    comment: "事件类型",
    length: 255,
  })
  name: string | null;
}
