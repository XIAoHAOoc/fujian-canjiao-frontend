CREATE TABLE IF NOT EXISTS teaching_user (
  id VARCHAR(36) PRIMARY KEY,
  username VARCHAR(64) NOT NULL UNIQUE,
  display_name VARCHAR(100) NOT NULL,
  password_hash VARCHAR(256) NOT NULL,
  role ENUM('admin','teacher','student') NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS teaching_session (
  id VARCHAR(36) PRIMARY KEY,
  user_id VARCHAR(36) NOT NULL,
  expires_at DATETIME NOT NULL,
  FOREIGN KEY (user_id) REFERENCES teaching_user(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS teaching_template (
  id VARCHAR(36) PRIMARY KEY,
  owner_id VARCHAR(36) NOT NULL,
  name VARCHAR(200) NOT NULL,
  definition LONGTEXT NOT NULL,
  version INT NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (owner_id) REFERENCES teaching_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS teaching_course (
  id VARCHAR(36) PRIMARY KEY,
  owner_id VARCHAR(36) NOT NULL,
  template_id VARCHAR(36) NOT NULL,
  name VARCHAR(200) NOT NULL,
  class_name VARCHAR(100) NOT NULL,
  snapshot LONGTEXT NOT NULL,
  status ENUM('draft','running','completed') NOT NULL DEFAULT 'draft',
  stage_index INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  started_at DATETIME NULL,
  completed_at DATETIME NULL,
  FOREIGN KEY (owner_id) REFERENCES teaching_user(id),
  FOREIGN KEY (template_id) REFERENCES teaching_template(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS teaching_group (
  id VARCHAR(36) PRIMARY KEY,
  course_id VARCHAR(36) NOT NULL,
  name VARCHAR(100) NOT NULL,
  UNIQUE KEY group_name (course_id, name),
  UNIQUE KEY group_course (id, course_id),
  FOREIGN KEY (course_id) REFERENCES teaching_course(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS teaching_member (
  course_id VARCHAR(36) NOT NULL,
  group_id VARCHAR(36) NOT NULL,
  user_id VARCHAR(36) NOT NULL,
  roles_json TEXT NOT NULL,
  PRIMARY KEY (course_id, user_id),
  FOREIGN KEY (group_id, course_id) REFERENCES teaching_group(id, course_id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES teaching_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS teaching_submission (
  id VARCHAR(36) PRIMARY KEY,
  course_id VARCHAR(36) NOT NULL,
  user_id VARCHAR(36) NOT NULL,
  question_id VARCHAR(36) NOT NULL,
  stage_index INT NOT NULL,
  answer_json LONGTEXT NOT NULL,
  score_cents INT NULL,
  feedback TEXT NULL,
  graded_by VARCHAR(36) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  graded_at DATETIME NULL,
  UNIQUE KEY one_answer (course_id, user_id, question_id),
  FOREIGN KEY (course_id) REFERENCES teaching_course(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES teaching_user(id),
  FOREIGN KEY (graded_by) REFERENCES teaching_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS teaching_audit (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  actor_id VARCHAR(36) NOT NULL,
  action VARCHAR(100) NOT NULL,
  subject_id VARCHAR(36) NOT NULL,
  detail TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
