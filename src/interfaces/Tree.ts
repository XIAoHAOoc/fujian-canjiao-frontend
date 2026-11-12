export interface Tree {
  name: string;
  owner: string;
  description: string;
  levels: string;
  seq: number;
  parentId: string;
  parent: Tree;
  children: Tree[];
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date;
  deletedBy: string;
}
