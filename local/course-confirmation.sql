ALTER TABLE teaching_course ADD COLUMN IF NOT EXISTS confirmation_mode ENUM('none','required') NOT NULL DEFAULT 'none';
ALTER TABLE teaching_course ADD COLUMN IF NOT EXISTS confirmation_version INT NOT NULL DEFAULT 0;
ALTER TABLE teaching_course ADD COLUMN IF NOT EXISTS confirmation_released BOOLEAN NOT NULL DEFAULT FALSE;
CREATE TABLE IF NOT EXISTS teaching_course_confirmation (
 id VARCHAR(36) PRIMARY KEY,
 course_id VARCHAR(36) NOT NULL,
 user_id VARCHAR(36) NOT NULL,
 snapshot_json LONGTEXT NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE KEY confirmation_student(course_id,user_id),
 FOREIGN KEY(course_id) REFERENCES teaching_course(id) ON DELETE CASCADE,
 FOREIGN KEY(user_id) REFERENCES teaching_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
