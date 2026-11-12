import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("yjfz_monitoring_dots_items_list", { schema: "fujiancanjiao" })
export class YjfzMonitoringDotsItemsList {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("int", { name: "items_id", comment: "监测项目ID" })
  itemsId: number;

  @Column("int", { name: "project_id", comment: "物质ID" })
  projectId: number;

  @Column("int", { name: "way_id", nullable: true, comment: "方法ID" })
  wayId: number | null;

  @Column("tinyint", { name: "belong", comment: "是否伴生物", width: 1 })
  belong: boolean;
}
