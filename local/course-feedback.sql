ALTER TABLE teaching_course ADD COLUMN IF NOT EXISTS feedback_mode ENUM('after_course','after_submit') NOT NULL DEFAULT 'after_course';
ALTER TABLE teaching_course ADD COLUMN IF NOT EXISTS feedback_version INT NOT NULL DEFAULT 0;
