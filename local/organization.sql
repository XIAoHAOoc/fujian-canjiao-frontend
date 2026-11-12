ALTER TABLE teaching_course ADD COLUMN IF NOT EXISTS organization_mode ENUM('parallel','collaborative') NOT NULL DEFAULT 'parallel';
ALTER TABLE teaching_course ADD COLUMN IF NOT EXISTS organization_version INT NOT NULL DEFAULT 0;
ALTER TABLE teaching_group ADD COLUMN IF NOT EXISTS node_kind ENUM('rescue','expert') NOT NULL DEFAULT 'rescue';
ALTER TABLE teaching_group ADD COLUMN IF NOT EXISTS duties_json TEXT NOT NULL DEFAULT '[]';
