import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("all_event_features", { schema: "fujiancanjiao" })
export class YjfzEventFeatures {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "name",
    nullable: true,
    comment: "事故特征",
    length: 255,
  })
  name: string | null;
}
