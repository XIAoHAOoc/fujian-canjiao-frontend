import {Column, Entity, OneToMany,PrimaryGeneratedColumn} from "typeorm";
import {YjzyPollution} from "./YjzyPollution";
import {YjfzDetectionData} from "./YjfzDetectionData";

@Entity("yjfz_detection_event", { schema: "fujiancanjiao" })
export class YjfzDetectionEvent {


  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;
  
  @Column("varchar", {
    name: "name",
    nullable: true,
    comment: "事故名称",
    length: 255,
  })
  name: string | null;

  @Column("int", { name: "type_id", nullable: true, comment: "事件类型" })
  typeId: number | null;

  @Column("int", { name: "features_id", nullable: true, comment: "事件特征" })
  featuresId: number | null;

  @Column("datetime", {
    name: "event_time",
    nullable: true,
    comment: "事故时间",
  })
  eventTime: Date | null;

  @OneToMany(() => YjfzDetectionData, (yjfzDetectionData) => yjfzDetectionData.detectionEvent)
  yjfzDetectionDatas: YjfzDetectionData[];
}
