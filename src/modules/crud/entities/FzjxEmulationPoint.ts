import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("fzjx_emulation_point", { schema: "fujiancanjiao" })
export class FzjxEmulationPoint {
  @PrimaryGeneratedColumn({
    type: "int",
    name: "point_id",
    comment: "点位布设id",
  })
  pointId: number;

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
    name: "point_species",
    nullable: true,
    comment: "布点种类",
    length: 255,
  })
  pointSpecies: string | null;

  @Column("varchar", {
    name: "lon",
    nullable: true,
    comment: "撤离路线经度",
    length: 255,
  })
  lon: string | null;

  @Column("varchar", {
    name: "lat",
    nullable: true,
    comment: "撤离路线纬度",
    length: 255,
  })
  lat: string | null;
}
