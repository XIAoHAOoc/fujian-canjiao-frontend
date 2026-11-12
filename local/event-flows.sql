ALTER TABLE operation_task MODIFY COLUMN status ENUM('todo','doing','submitted','done','cancelled') NOT NULL DEFAULT 'todo';
CREATE TABLE IF NOT EXISTS operation_flow_plan(
 event_id VARCHAR(36) PRIMARY KEY,definition_json LONGTEXT NOT NULL,version INT NOT NULL DEFAULT 1,updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY(event_id) REFERENCES operation_event(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS operation_flow_plan_revision(
 event_id VARCHAR(36) NOT NULL,version INT NOT NULL,definition_json LONGTEXT NOT NULL,PRIMARY KEY(event_id,version),FOREIGN KEY(event_id) REFERENCES operation_event(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS operation_flow_run(
 id VARCHAR(36) PRIMARY KEY,event_id VARCHAR(36) NOT NULL,plan_version INT NOT NULL,snapshot_json LONGTEXT NOT NULL,step_index INT NOT NULL DEFAULT 0,
 status ENUM('running','completed','cancelled') NOT NULL DEFAULT 'running',version INT NOT NULL DEFAULT 1,creator_id VARCHAR(36) NOT NULL,cancel_note TEXT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,completed_at DATETIME NULL,INDEX run_event(event_id,status),FOREIGN KEY(event_id) REFERENCES operation_event(id),FOREIGN KEY(creator_id) REFERENCES teaching_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS operation_flow_task(
 run_id VARCHAR(36) NOT NULL,step_index INT NOT NULL,task_id VARCHAR(36) PRIMARY KEY,FOREIGN KEY(run_id) REFERENCES operation_flow_run(id),FOREIGN KEY(task_id) REFERENCES operation_task(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS operation_flow_completion(
 run_id VARCHAR(36) NOT NULL,step_index INT NOT NULL,note TEXT NOT NULL,reviewer_id VARCHAR(36) NOT NULL,completed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(run_id,step_index),FOREIGN KEY(run_id) REFERENCES operation_flow_run(id),FOREIGN KEY(reviewer_id) REFERENCES teaching_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS operation_chat_group(
 id VARCHAR(36) PRIMARY KEY,event_id VARCHAR(36) NOT NULL,name VARCHAR(100) NOT NULL,creator_id VARCHAR(36) NOT NULL,archived BOOLEAN NOT NULL DEFAULT 0,version INT NOT NULL DEFAULT 1,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,FOREIGN KEY(event_id) REFERENCES operation_event(id),FOREIGN KEY(creator_id) REFERENCES teaching_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS operation_chat_member(
 group_id VARCHAR(36) NOT NULL,user_id VARCHAR(36) NOT NULL,PRIMARY KEY(group_id,user_id),FOREIGN KEY(group_id) REFERENCES operation_chat_group(id),FOREIGN KEY(user_id) REFERENCES teaching_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS operation_chat_message(
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,group_id VARCHAR(36) NOT NULL,author_id VARCHAR(36) NOT NULL,request_id VARCHAR(36) NOT NULL UNIQUE,body TEXT NOT NULL,created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 INDEX group_messages(group_id,id),FOREIGN KEY(group_id) REFERENCES operation_chat_group(id),FOREIGN KEY(author_id) REFERENCES teaching_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

ALTER TABLE operation_flow_run ADD COLUMN IF NOT EXISTS sequence BIGINT UNSIGNED NOT NULL AUTO_INCREMENT UNIQUE;

CREATE TABLE IF NOT EXISTS operation_chat_read (
 group_id VARCHAR(36) NOT NULL,user_id VARCHAR(36) NOT NULL,last_message_id BIGINT UNSIGNED NOT NULL DEFAULT 0,
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 PRIMARY KEY(group_id,user_id),FOREIGN KEY(group_id) REFERENCES operation_chat_group(id),FOREIGN KEY(user_id) REFERENCES teaching_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS operation_chat_file (
 id VARCHAR(36) PRIMARY KEY, message_id BIGINT UNSIGNED NOT NULL UNIQUE,
 filename VARCHAR(200) NOT NULL, bytes INT NOT NULL, sha256 CHAR(64) NOT NULL,
 FOREIGN KEY(message_id) REFERENCES operation_chat_message(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
