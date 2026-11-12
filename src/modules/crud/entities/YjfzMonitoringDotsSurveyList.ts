import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("yjfz_monitoring_dots_survey_list", { schema: "fujiancanjiao" })
export class YjfzMonitoringDotsSurveyList {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("int", { name: "item_id", comment: "监测项目ID" })
  itemId: number;

  @Column("int", { name: "survey_id", comment: "调查项目ID" })
  surveyId: number;
}
