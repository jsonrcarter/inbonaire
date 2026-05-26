-- Add target resource columns to security_audit_logs for business-edit auditing
-- Applied via drizzle-kit push; this file serves as a deployment reference
ALTER TABLE security_audit_logs ADD COLUMN IF NOT EXISTS target_resource_type text;
ALTER TABLE security_audit_logs ADD COLUMN IF NOT EXISTS target_resource_id integer;
