import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { YjzyExpertResources } from "./YjzyExpertResources";

@Entity("yjzy_expert", { schema: "fujiancanjiao" })
export class YjzyExpert {
  @PrimaryGeneratedColumn({ type: "int", name: "id", comment: "主键" })
  id: number;

  @Column("varchar", { name: "name", comment: "专家名", length: 32 })
  name: string;

  @Column("varchar", {
    name: "professional",
    nullable: true,
    comment: "专业领域",
    length: 64,
  })
  professional: string | null;

  @Column("varchar", {
    name: "office",
    nullable: true,
    comment: "职称、职务",
    length: 32,
  })
  office: string | null;

  @Column("varchar", { name: "phone", comment: "联系电话", length: 16 })
  phone: string;

  @Column("int", {
    name: "expert_resources_id",
    nullable: true,
    comment: "所属单位",
  })
  expertResourcesId: number | null;

  @ManyToOne(() => YjzyExpertResources, (yjzyExpertResources) => yjzyExpertResources.YjzyExperts, {
    createForeignKeyConstraints: false
  })
  @JoinColumn([{ name: "expert_resources_id", referencedColumnName: "id" }])
  resources: YjzyExpertResources;
}
