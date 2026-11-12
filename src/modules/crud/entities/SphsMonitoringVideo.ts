import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("sphs_monitoring_video", { schema: "fujiancanjiao" })
export class SphsMonitoringVideo {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", {
    name: "video_name",
    nullable: true,
    comment: "视频名称",
    length: 64,
  })
  videoName: string | null;

  @Column("varchar", {
    name: "video_url",
    nullable: true,
    comment: "视频路径",
    length: 128,
  })
  videoUrl: string | null;
}
