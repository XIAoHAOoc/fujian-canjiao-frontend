ALTER TABLE teaching_course ADD COLUMN IF NOT EXISTS dispatch_mode ENUM('automatic','instruction') NOT NULL DEFAULT 'automatic';
ALTER TABLE teaching_course ADD COLUMN IF NOT EXISTS dispatch_version INT NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS teaching_instruction(
 id VARCHAR(36) PRIMARY KEY,course_id VARCHAR(36) NOT NULL,stage_index INT NOT NULL,question_id VARCHAR(36) NOT NULL,user_id VARCHAR(36) NOT NULL,
 actor_id VARCHAR(36) NOT NULL,note TEXT NOT NULL,created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE KEY one_release(course_id,user_id,question_id),FOREIGN KEY(course_id) REFERENCES teaching_course(id) ON DELETE CASCADE,FOREIGN KEY(user_id) REFERENCES teaching_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS teaching_instruction_batch(
 id VARCHAR(36) PRIMARY KEY,course_id VARCHAR(36) NOT NULL,payload_hash VARCHAR(64) NOT NULL,result_json TEXT NOT NULL,
 FOREIGN KEY(course_id) REFERENCES teaching_course(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
