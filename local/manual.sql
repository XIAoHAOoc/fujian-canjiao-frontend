CREATE TABLE IF NOT EXISTS operation_form_record (
 id VARCHAR(36) PRIMARY KEY, workflow VARCHAR(60) NOT NULL, event_id VARCHAR(36) NULL, author_id VARCHAR(36) NOT NULL,
 title VARCHAR(200) NOT NULL, definition_json LONGTEXT NOT NULL, data_json LONGTEXT NOT NULL,
 completed_json TEXT NOT NULL, current_step VARCHAR(60) NOT NULL,
 status ENUM('draft','submitted','approved','returned','finished') NOT NULL DEFAULT 'draft',
 version INT NOT NULL DEFAULT 1, score DOUBLE NULL, feedback TEXT NULL, reviewer_id VARCHAR(36) NULL,
 report_id VARCHAR(36) NULL, applied_at DATETIME NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 INDEX form_author(author_id,workflow), INDEX form_event(event_id),
 FOREIGN KEY(event_id) REFERENCES operation_event(id), FOREIGN KEY(author_id) REFERENCES teaching_user(id),
 FOREIGN KEY(reviewer_id) REFERENCES teaching_user(id), FOREIGN KEY(report_id) REFERENCES operation_report(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS operation_form_attachment (
 record_id VARCHAR(36) NOT NULL, attachment_id VARCHAR(36) NOT NULL,
 PRIMARY KEY(record_id,attachment_id), FOREIGN KEY(record_id) REFERENCES operation_form_record(id),
 FOREIGN KEY(attachment_id) REFERENCES operation_attachment(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
