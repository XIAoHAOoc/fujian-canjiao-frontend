import { Column, Entity, Index, PrimaryGeneratedColumn } from "typeorm";

@Index("team_unique", ["name"], { unique: true })
@Entity("yjzy_emergencies_team", { schema: "fujiancanjiao" })
export class YjzyEmergenciesTeam {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "belong_unit",
    nullable: true,
    comment: "所属单位",
    length: 128,
  })
  belongUnit: string | null;

  @Column("varchar", {
    name: "name",
    unique: true,
    comment: "队伍名称",
    length: 128,
  })
  name: string;

  @Column("int", { name: "people_num", nullable: true, comment: "人数" })
  peopleNum: number | null;

  @Column("varchar", { name: "professional", comment: "专业领域", length: 255 })
  professional: string;

  @Column("varchar", { name: "contact", comment: "联系人", length: 32 })
  contact: string;

  @Column("varchar", { name: "phone", comment: "联系电话", length: 16 })
  phone: string;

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
    name: "file_url",
    nullable: true,
    comment: "文件路径",
    length: 128,
  })
  fileUrl: string | null;
}
