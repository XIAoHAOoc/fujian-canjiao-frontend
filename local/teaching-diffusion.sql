CREATE TABLE IF NOT EXISTS teaching_diffusion_config (
  id VARCHAR(36) PRIMARY KEY,
  event_id VARCHAR(36) NOT NULL,
  owner_id VARCHAR(36) NOT NULL,
  scenario_id VARCHAR(100) NOT NULL,
  phase VARCHAR(20) NOT NULL,
  config_json LONGTEXT NOT NULL,
  version INT NOT NULL DEFAULT 1,
  published TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_teaching_diffusion_config (event_id, scenario_id, phase),
  KEY idx_teaching_diffusion_config_event (event_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS teaching_diffusion_lab (
  id VARCHAR(36) PRIMARY KEY,
  event_id VARCHAR(36) NOT NULL,
  student_id VARCHAR(36) NOT NULL,
  config_id VARCHAR(36) NOT NULL,
  scenario_id VARCHAR(100) NOT NULL,
  phase VARCHAR(20) NOT NULL,
  input_json LONGTEXT NOT NULL,
  result_model_id VARCHAR(36) NULL,
  checks_json LONGTEXT NOT NULL,
  observations_json LONGTEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'draft',
  score_cents INT NULL,
  feedback TEXT NULL,
  version INT NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  submitted_at TIMESTAMP NULL,
  reviewed_at TIMESTAMP NULL,
  UNIQUE KEY uq_teaching_diffusion_lab (event_id, student_id, config_id),
  KEY idx_teaching_diffusion_lab_event (event_id),
  KEY idx_teaching_diffusion_lab_student (student_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
ALTER TABLE teaching_diffusion_lab ADD COLUMN IF NOT EXISTS result_json LONGTEXT NULL AFTER result_model_id;
ALTER TABLE teaching_diffusion_lab ADD COLUMN IF NOT EXISTS revision_target VARCHAR(20) NULL AFTER feedback;

CREATE TABLE IF NOT EXISTS teaching_diffusion_demo_progress (
  config_id VARCHAR(36) NOT NULL,
  student_id VARCHAR(36) NOT NULL,
  case_id INT NOT NULL,
  case_version INT NOT NULL,
  stage_index INT NOT NULL,
  completed_json LONGTEXT NOT NULL,
  resume_action_id VARCHAR(50) NULL,
  version INT NOT NULL DEFAULT 1,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY(config_id,student_id,case_id,case_version),
  FOREIGN KEY(config_id) REFERENCES teaching_diffusion_config(id),
  FOREIGN KEY(student_id) REFERENCES teaching_user(id),
  FOREIGN KEY(case_id,case_version) REFERENCES operation_case_revision(case_id,version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
