import { Column, Entity } from "typeorm";

@Entity("scjx_pollutant_later_data", { schema: "fujiancanjiao" })
export class ScjxPollutantLaterData {
  @Column("int", { primary: true, name: "id", comment: "主键" })
  id: number;

  @Column("int", {
    name: "pollutant_later_id",
    nullable: true,
    comment: "污染事务后期id",
  })
  pollutantLaterId: number | null;

  @Column("varchar", {
    name: "column_a",
    nullable: true,
    comment: "a物质",
    length: 255,
  })
  columnA: string | null;

  @Column("varchar", {
    name: "column_b",
    nullable: true,
    comment: "b物质",
    length: 255,
  })
  columnB: string | null;

  @Column("varchar", {
    name: "column_c",
    nullable: true,
    comment: "c物质",
    length: 255,
  })
  columnC: string | null;
}
