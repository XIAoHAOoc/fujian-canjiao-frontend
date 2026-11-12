import { Column, Entity } from "typeorm";

@Entity("scjx_user", { schema: "fujiancanjiao" })
export class ScjxUser {
  @Column("varchar", { primary: true, name: "id", comment: "主键", length: 36 })
  id: string;

  @Column("varchar", {
    name: "name",
    nullable: true,
    comment: "用户名",
    length: 64,
  })
  name: string | null;
}
