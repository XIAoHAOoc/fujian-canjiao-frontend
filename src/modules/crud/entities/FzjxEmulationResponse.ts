import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("fzjx_emulation_response", { schema: "fujian_canjiao" })
export class FzjxEmulationResponse {
  @PrimaryGeneratedColumn({
    type: "int",
    name: "response_id",
    comment: "应急响应唯一id",
  })
  responseId: number;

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
    name: "response_value",
    nullable: true,
    comment: "应急响应文本内容",
    length: 1024,
  })
  responseValue: string | null;
}
