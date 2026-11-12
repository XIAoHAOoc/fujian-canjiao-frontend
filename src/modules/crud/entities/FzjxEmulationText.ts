import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("fzjx_emulation_text", { schema: "fujiancanjiao" })
export class FzjxEmulationText {
  @PrimaryGeneratedColumn({
    type: "int",
    name: "emulation_id",
    comment: "仿真教学唯一id",
  })
  emulationId: number;

  @Column("int", { name: "event_id", nullable: true, comment: "事件id" })
  eventId: number | null;

  @Column("varchar", {
    name: "event_link",
    nullable: true,
    comment: "事件环节",
    length: 255,
  })
  eventLink: string | null;

  @Column("varchar", {
    name: "event_action",
    nullable: true,
    comment: "事件动作",
    length: 255,
  })
  eventAction: string | null;

  @Column("varchar", {
    name: "action_value",
    nullable: true,
    comment: "该动作正下方文本内容",
    length: 1024,
  })
  actionValue: string | null;
}
