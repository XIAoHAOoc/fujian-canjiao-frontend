import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("fzjx_emulation_resource", { schema: "fujian_canjiao" })
export class FzjxEmulationResource {
  @PrimaryGeneratedColumn({
    type: "int",
    name: "resource_id",
    comment: "资源调动唯一id",
  })
  resourceId: number;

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
    name: "resource_value",
    nullable: true,
    comment: "资源调动选择内容",
    length: 1024,
  })
  resourceValue: string | null;
}
