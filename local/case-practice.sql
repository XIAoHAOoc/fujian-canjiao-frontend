CREATE TABLE IF NOT EXISTS operation_case_practice (
 user_id VARCHAR(36) NOT NULL,
 case_id INT NOT NULL,
 case_version INT NOT NULL,
 version INT NOT NULL DEFAULT 1,
 response_json LONGTEXT NOT NULL,
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 submitted_at TIMESTAMP NULL DEFAULT NULL,
 PRIMARY KEY(user_id,case_id,case_version),
 INDEX case_practice_review(case_id,submitted_at),
 FOREIGN KEY(user_id) REFERENCES teaching_user(id),
 FOREIGN KEY(case_id,case_version) REFERENCES operation_case_revision(case_id,version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Append-only review history; old practice rows and their original columns remain valid.
CREATE TABLE IF NOT EXISTS operation_case_practice_review (
 user_id VARCHAR(36) NOT NULL,
 case_id INT NOT NULL,
 case_version INT NOT NULL,
 review_version INT NOT NULL,
 reviewer_id VARCHAR(36) NOT NULL,
 action VARCHAR(12) NOT NULL,
 score SMALLINT NULL,
 feedback TEXT NOT NULL,
 submitted_response_json LONGTEXT NOT NULL,
 reviewed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(user_id,case_id,case_version,review_version),
 FOREIGN KEY(user_id,case_id,case_version) REFERENCES operation_case_practice(user_id,case_id,case_version),
 FOREIGN KEY(reviewer_id) REFERENCES teaching_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
