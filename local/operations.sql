CREATE TABLE IF NOT EXISTS operation_record (
 id VARCHAR(36) PRIMARY KEY, kind VARCHAR(100) NOT NULL, owner_id VARCHAR(36) NOT NULL,
 title VARCHAR(300) NOT NULL, data_json LONGTEXT NOT NULL, published BOOLEAN NOT NULL DEFAULT FALSE,
 archived BOOLEAN NOT NULL DEFAULT FALSE, version INT NOT NULL DEFAULT 1,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 INDEX record_kind(kind,archived), FOREIGN KEY(owner_id) REFERENCES teaching_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS operation_reference (
 record_id VARCHAR(36) NOT NULL, target_id VARCHAR(36) NOT NULL, PRIMARY KEY(record_id,target_id),
 FOREIGN KEY(record_id) REFERENCES operation_record(id) ON DELETE CASCADE,
 FOREIGN KEY(target_id) REFERENCES operation_record(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS operation_event (
 id VARCHAR(36) PRIMARY KEY, owner_id VARCHAR(36) NOT NULL, name VARCHAR(200) NOT NULL, category VARCHAR(100) NOT NULL,
 description TEXT NOT NULL, location VARCHAR(300) NOT NULL, lon DOUBLE NULL, lat DOUBLE NULL,
 occurred_at DATETIME NOT NULL, stage ENUM('reported','assessed','responding','monitoring','recovery','closed') NOT NULL DEFAULT 'reported',
 response_level INT NULL, assessment TEXT NULL, version INT NOT NULL DEFAULT 1,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY(owner_id) REFERENCES teaching_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS operation_member (
 event_id VARCHAR(36) NOT NULL, user_id VARCHAR(36) NOT NULL, role ENUM('operator','observer') NOT NULL,
 PRIMARY KEY(event_id,user_id), FOREIGN KEY(event_id) REFERENCES operation_event(id), FOREIGN KEY(user_id) REFERENCES teaching_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS operation_entry (
 id VARCHAR(36) PRIMARY KEY, event_id VARCHAR(36) NOT NULL, author_id VARCHAR(36) NOT NULL,
 category VARCHAR(40) NOT NULL, title VARCHAR(200) NOT NULL, content TEXT NOT NULL,
 happened_at DATETIME NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(event_id) REFERENCES operation_event(id), FOREIGN KEY(author_id) REFERENCES teaching_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS operation_task (
 id VARCHAR(36) PRIMARY KEY, event_id VARCHAR(36) NOT NULL, creator_id VARCHAR(36) NOT NULL,
 assignee_id VARCHAR(36) NOT NULL, title VARCHAR(200) NOT NULL, description TEXT NOT NULL,
 status ENUM('todo','doing','submitted','done') NOT NULL DEFAULT 'todo', evidence TEXT NULL, review_note TEXT NULL,
 due_at DATETIME NULL, version INT NOT NULL DEFAULT 1, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(event_id) REFERENCES operation_event(id), FOREIGN KEY(assignee_id) REFERENCES teaching_user(id), FOREIGN KEY(creator_id) REFERENCES teaching_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS operation_inventory (
 id VARCHAR(36) PRIMARY KEY, record_id VARCHAR(36) NOT NULL UNIQUE, owner_id VARCHAR(36) NOT NULL,
 name VARCHAR(300) NOT NULL, unit VARCHAR(40) NOT NULL, total_milli BIGINT NOT NULL,
 reserved_milli BIGINT NOT NULL DEFAULT 0, version INT NOT NULL DEFAULT 1,
 FOREIGN KEY(record_id) REFERENCES operation_record(id), FOREIGN KEY(owner_id) REFERENCES teaching_user(id),
 CHECK(total_milli>=0), CHECK(reserved_milli>=0), CHECK(reserved_milli<=total_milli)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS operation_dispatch (
 id VARCHAR(36) PRIMARY KEY, event_id VARCHAR(36) NOT NULL, inventory_id VARCHAR(36) NOT NULL,
 actor_id VARCHAR(36) NOT NULL, quantity_milli BIGINT NOT NULL, returned_milli BIGINT NOT NULL DEFAULT 0,
 request_id VARCHAR(36) NOT NULL UNIQUE, version INT NOT NULL DEFAULT 1,
 purpose TEXT NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(event_id) REFERENCES operation_event(id), FOREIGN KEY(inventory_id) REFERENCES operation_inventory(id), FOREIGN KEY(actor_id) REFERENCES teaching_user(id),
 CHECK(quantity_milli>0), CHECK(returned_milli>=0), CHECK(returned_milli<=quantity_milli)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS operation_point (
 id VARCHAR(36) PRIMARY KEY, event_id VARCHAR(36) NOT NULL, name VARCHAR(200) NOT NULL, lon DOUBLE NOT NULL, lat DOUBLE NOT NULL,
 parameter_name VARCHAR(100) NOT NULL, unit VARCHAR(40) NOT NULL, method VARCHAR(300) NOT NULL,
 frequency_minutes INT NOT NULL, lower_limit DOUBLE NULL, upper_limit DOUBLE NULL,
 plan_status ENUM('draft','approved') NOT NULL DEFAULT 'draft', active BOOLEAN NOT NULL DEFAULT TRUE,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(event_id) REFERENCES operation_event(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS operation_measurement (
 id VARCHAR(36) PRIMARY KEY, point_id VARCHAR(36) NOT NULL, author_id VARCHAR(36) NOT NULL,
 value DOUBLE NOT NULL, measured_at DATETIME NOT NULL, source VARCHAR(100) NOT NULL,
 quality ENUM('pending','accepted','rejected') NOT NULL DEFAULT 'pending', reviewer_id VARCHAR(36) NULL, review_note TEXT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, INDEX point_time(point_id,measured_at),
 FOREIGN KEY(point_id) REFERENCES operation_point(id), FOREIGN KEY(author_id) REFERENCES teaching_user(id), FOREIGN KEY(reviewer_id) REFERENCES teaching_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
ALTER TABLE operation_measurement ADD COLUMN IF NOT EXISTS lon DOUBLE NULL;
ALTER TABLE operation_measurement ADD COLUMN IF NOT EXISTS lat DOUBLE NULL;
CREATE TABLE IF NOT EXISTS operation_ship_voyage (
 id VARCHAR(36) PRIMARY KEY, event_id VARCHAR(36) NOT NULL,
 vessel_number VARCHAR(100) NOT NULL, water_name VARCHAR(200) NOT NULL, water_standard TINYINT UNSIGNED NULL,
 source VARCHAR(100) NOT NULL, start_at DATETIME NOT NULL, end_at DATETIME NOT NULL,
 version INT UNSIGNED NOT NULL DEFAULT 1,
 INDEX voyage_event_time(event_id,start_at,end_at),
 FOREIGN KEY(event_id) REFERENCES operation_event(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS operation_alert (
 id VARCHAR(36) PRIMARY KEY, point_id VARCHAR(36) NOT NULL, measurement_id VARCHAR(36) NOT NULL,
 status ENUM('open','acknowledged','resolved') NOT NULL DEFAULT 'open', reason TEXT NOT NULL, resolution TEXT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, resolved_at DATETIME NULL,
 FOREIGN KEY(point_id) REFERENCES operation_point(id), FOREIGN KEY(measurement_id) REFERENCES operation_measurement(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS operation_report (
 id VARCHAR(36) PRIMARY KEY, event_id VARCHAR(36) NOT NULL, author_id VARCHAR(36) NOT NULL,
 title VARCHAR(200) NOT NULL, kind VARCHAR(100) NOT NULL, sections_json LONGTEXT NOT NULL,
 status ENUM('draft','submitted','approved','returned') NOT NULL DEFAULT 'draft', review_note TEXT NULL,
 version INT NOT NULL DEFAULT 1, reviewer_id VARCHAR(36) NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY(event_id) REFERENCES operation_event(id), FOREIGN KEY(author_id) REFERENCES teaching_user(id), FOREIGN KEY(reviewer_id) REFERENCES teaching_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
ALTER TABLE operation_report ADD COLUMN IF NOT EXISTS archived BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE operation_report ADD COLUMN IF NOT EXISTS ship_voyage_id VARCHAR(36) NULL;
ALTER TABLE operation_report ADD INDEX IF NOT EXISTS report_voyage(event_id,ship_voyage_id);
CREATE TABLE IF NOT EXISTS operation_report_attachment (
 id VARCHAR(36) PRIMARY KEY, report_id VARCHAR(36) NOT NULL, filename VARCHAR(200) NOT NULL,
 bytes INT NOT NULL, sha256 VARCHAR(64) NOT NULL, archived BOOLEAN NOT NULL DEFAULT FALSE,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(report_id) REFERENCES operation_report(id), INDEX report_files(report_id,archived)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS operation_feature (
 id VARCHAR(36) PRIMARY KEY, event_id VARCHAR(36) NOT NULL, author_id VARCHAR(36) NOT NULL,
 name VARCHAR(200) NOT NULL, category VARCHAR(50) NOT NULL, geojson LONGTEXT NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(event_id) REFERENCES operation_event(id), FOREIGN KEY(author_id) REFERENCES teaching_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS operation_model (
 id VARCHAR(36) PRIMARY KEY, event_id VARCHAR(36) NULL, author_id VARCHAR(36) NOT NULL,
 name VARCHAR(200) NOT NULL, model VARCHAR(100) NOT NULL, model_version VARCHAR(40) NOT NULL,
 input_json LONGTEXT NOT NULL, output_json LONGTEXT NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(event_id) REFERENCES operation_event(id), FOREIGN KEY(author_id) REFERENCES teaching_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS operation_attachment (
 id VARCHAR(36) PRIMARY KEY, event_id VARCHAR(36) NULL, owner_id VARCHAR(36) NOT NULL,
 filename VARCHAR(200) NOT NULL, mime VARCHAR(120) NOT NULL, bytes INT NOT NULL, sha256 VARCHAR(64) NOT NULL,
 archived BOOLEAN NOT NULL DEFAULT FALSE, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(event_id) REFERENCES operation_event(id), FOREIGN KEY(owner_id) REFERENCES teaching_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS operation_record_attachment (
 record_id VARCHAR(36) NOT NULL, attachment_id VARCHAR(36) NOT NULL, PRIMARY KEY(record_id,attachment_id),
 FOREIGN KEY(record_id) REFERENCES operation_record(id) ON DELETE CASCADE,
 FOREIGN KEY(attachment_id) REFERENCES operation_attachment(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS operation_room (
 id VARCHAR(36) PRIMARY KEY, owner_id VARCHAR(36) NOT NULL, event_id VARCHAR(36) NULL,
 name VARCHAR(200) NOT NULL, join_code VARCHAR(24) NOT NULL UNIQUE, closed BOOLEAN NOT NULL DEFAULT FALSE,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(owner_id) REFERENCES teaching_user(id), FOREIGN KEY(event_id) REFERENCES operation_event(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS operation_participant (
 id VARCHAR(36) PRIMARY KEY, room_id VARCHAR(36) NOT NULL, user_id VARCHAR(36) NOT NULL, session_id VARCHAR(36) NOT NULL,
 last_seen DATETIME NOT NULL, FOREIGN KEY(room_id) REFERENCES operation_room(id), FOREIGN KEY(user_id) REFERENCES teaching_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS operation_case_progress (
 user_id VARCHAR(36) NOT NULL, case_id INT NOT NULL, stage_index INT NOT NULL DEFAULT 0,
 completed_json TEXT NOT NULL, version INT NOT NULL DEFAULT 1,
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 PRIMARY KEY(user_id,case_id), FOREIGN KEY(user_id) REFERENCES teaching_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS operation_signal (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, room_id VARCHAR(36) NOT NULL, sender_id VARCHAR(36) NOT NULL,
 target_id VARCHAR(36) NOT NULL, payload TEXT NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 INDEX target_poll(target_id,id), FOREIGN KEY(room_id) REFERENCES operation_room(id),
 FOREIGN KEY(sender_id) REFERENCES operation_participant(id), FOREIGN KEY(target_id) REFERENCES operation_participant(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
ALTER TABLE operation_measurement ADD COLUMN IF NOT EXISTS version INT NOT NULL DEFAULT 1;
ALTER TABLE operation_measurement ADD COLUMN IF NOT EXISTS voided BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS operation_diffusion_classroom (
 event_id VARCHAR(36) PRIMARY KEY, preset_id VARCHAR(36) NOT NULL,
 FOREIGN KEY(event_id) REFERENCES operation_event(id),
 FOREIGN KEY(preset_id) REFERENCES operation_model(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
