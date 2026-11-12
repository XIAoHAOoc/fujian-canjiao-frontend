import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("fzjx_emulation_loc", { schema: "fujiancanjiao" })
export class FzjxEmulationLoc {
  @PrimaryGeneratedColumn({
    type: "int",
    name: "location_id",
    comment: "撤离路线唯一id",
  })
  locationId: number;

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

  @Column("int", { name: "route_number", nullable: true, comment: "路线条数" })
  routeNumber: number | null;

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
