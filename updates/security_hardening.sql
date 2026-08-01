-- Performance + maintenance improvements (run alongside existing schema)
CREATE INDEX IF NOT EXISTS idx_rate_limits_cleanup ON rate_limits(request_time);
CREATE INDEX IF NOT EXISTS idx_login_attempts_cleanup ON login_attempts(created_at);

-- Login tracking indexes for fast admin/client session lookups
CREATE INDEX IF NOT EXISTS idx_admin_session ON admin_login_details(session_id);
CREATE INDEX IF NOT EXISTS idx_client_session ON client_login_details(session_id);
CREATE INDEX IF NOT EXISTS idx_admin_login_time ON admin_login_details(login_time);
CREATE INDEX IF NOT EXISTS idx_client_login_time ON client_login_details(login_time);

-- Optional: text search optimization
CREATE FULLTEXT INDEX IF NOT EXISTS idx_requests_search ON requests(client_name, issue_description) WITH PARSER ngram;

-- Optional cleanup procedure for old rate_limits records (runs manually or via cron)
DELIMITER $$
CREATE PROCEDURE IF NOT EXISTS CleanupRateLimits()
BEGIN
    DELETE FROM rate_limits WHERE request_time < NOW() - INTERVAL 7 DAY;
END$$
DELIMITER ;
