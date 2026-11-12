import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("fzjx_teaching_information_card", { schema: "fujiancanjiao" })
export class FzjxTeachingInformationCard {
  @PrimaryGeneratedColumn({
    type: "int",
    name: "card_id",
    comment: "教学信息卡id",
  })
  cardId: number;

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
    name: "card_title",
    nullable: true,
    comment: "教学信息卡标题",
    length: 255,
  })
  cardTitle: string | null;

  @Column("varchar", {
    name: "card_value",
    nullable: true,
    comment: "教学信息卡内容",
    length: 2048,
  })
  cardValue: string | null;
}
