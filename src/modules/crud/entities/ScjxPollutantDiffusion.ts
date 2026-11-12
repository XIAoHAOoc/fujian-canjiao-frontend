import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("scjx_pollutant_diffusion", { schema: "fujiancanjiao" })
export class ScjxPollutantDiffusion {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "event_name",
    nullable: true,
    comment: "污染事件名称",
    length: 128,
  })
  eventName: string | null;

  @Column("varchar", {
    name: "pollutant",
    nullable: true,
    comment: "污染物",
    length: 128,
  })
  pollutant: string | null;

  @Column("datetime", {
    name: "happen_date",
    nullable: true,
    comment: "发生事件",
  })
  happenDate: Date | null;

  @Column("decimal", {
    name: "lon",
    nullable: true,
    comment: "经度",
    precision: 12,
    scale: 8,
  })
  lon: string | null;

  @Column("decimal", {
    name: "lat",
    nullable: true,
    comment: "纬度",
    precision: 12,
    scale: 8,
  })
  lat: string | null;

  @Column("varchar", {
    name: "scale",
    nullable: true,
    comment: "规模",
    length: 255,
  })
  scale: string | null;
}
