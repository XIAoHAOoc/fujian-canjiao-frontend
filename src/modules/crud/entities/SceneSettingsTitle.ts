import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("scene_settings_title", { schema: "fujiancanjiao" })
export class SceneSettingsTitle {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("int", { name: "event_id", nullable: true, comment: "案例ID" })
  eventId: number | null;

  @Column("varchar", {
    name: "event_name",
    nullable: true,
    comment: "案例名称",
    length: 255,
  })
  eventName: string | null;

  @Column("int", { name: "duty_id", nullable: true, comment: "职责ID" })
  dutyId: number | null;

  @Column("int", { name: "tache_id", nullable: true, comment: "环节ID" })
  tacheId: number | null;

  @Column("varchar", {
    name: "scene_title",
    nullable: true,
    comment: "题目",
    length: 255,
  })
  sceneTitle: string | null;

  @Column("varchar", {
    name: "tips",
    nullable: true,
    comment: "提示",
    length: 255,
  })
  tips: string | null;

  @Column("varchar", {
    name: "parse",
    nullable: true,
    comment: "解析",
    length: 255,
  })
  parse: string | null;

  @Column("varchar", {
    name: "title_type",
    nullable: true,
    comment: "题目类型  选择：select 排序：sort",
    length: 32,
  })
  titleType: string | null;

  @Column("varchar", {
    name: "file_url",
    nullable: true,
    comment: "底图路径",
    length: 125,
    default: () => "''",
  })
  fileUrl: string | null;
}
