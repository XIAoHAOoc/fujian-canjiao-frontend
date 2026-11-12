import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("fzjx_emulation_area", { schema: "fujiancanjiao" })
export class FzjxEmulationArea {
  @PrimaryGeneratedColumn({ name: "area_id", comment: "区域信息id" })
  areaId: number;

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
    name: "area",
    nullable: true,
    comment: "区域名称",
    length: 255,
  })
  area: string | null;

  @Column("varchar", {
    name: "distance",
    nullable: true,
    comment: "区域距离",
    length: 255,
  })
  distance: string | null;
}
