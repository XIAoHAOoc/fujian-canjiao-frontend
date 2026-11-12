import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("fzjx_emulation_image", { schema: "fujiancanjiao" })
export class FzjxEmulationImage {
  @PrimaryGeneratedColumn({ type: "int", name: "image_id", comment: "图片id" })
  imageId: number;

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
    name: "image",
    nullable: true,
    comment: "图片",
    length: 255,
  })
  image: string | null;

  @Column("varchar", {
    name: "lon",
    nullable: true,
    comment: "图片经度",
    length: 255,
  })
  lon: string | null;

  @Column("varchar", {
    name: "lat",
    nullable: true,
    comment: "图片纬度",
    length: 255,
  })
  lat: string | null;
}
