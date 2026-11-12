CREATE TABLE IF NOT EXISTS operation_equipment_video (
  id CHAR(36) NOT NULL PRIMARY KEY,
  event_id VARCHAR(36) NOT NULL,
  device ENUM('drone','boat','vehicle') NOT NULL,
  version INT UNSIGNED NOT NULL,
  owner_id VARCHAR(36) NOT NULL,
  filename VARCHAR(200) NOT NULL,
  mime VARCHAR(32) NOT NULL,
  bytes INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY equipment_video_version (event_id,device,version),
  FOREIGN KEY (event_id) REFERENCES operation_event(id),
  FOREIGN KEY (owner_id) REFERENCES teaching_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
