import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("scene_settings_question", { schema: "fujiancanjiao" })
export class SceneSettingsQuestion {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键ID" })
  id: number;

  @Column("int", {
    name: "title_id",
    nullable: true,
    comment: "场景设置题目ID",
  })
  titleId: number | null;

  @Column("varchar", {
    name: "scene_question",
    nullable: true,
    comment: "场景问题",
    length: 255,
  })
  sceneQuestion: string | null;

  @Column("varchar", {
    name: "status",
    nullable: true,
    comment: "选择：true，false；\r\n排序：1，2，3，4",
    length: 10,
  })
  status: string | null;
}
