-- Add per-business clock QR rotation offset.
-- Used by /api/business/clock-qr (generation) and parseDeterministicClockQR
-- (validation) so that POST /api/business/clock-qr/regenerate actually
-- invalidates previously displayed QR codes and the offset survives server
-- restarts.
ALTER TABLE businesses
  ADD COLUMN IF NOT EXISTS clock_qr_offset integer NOT NULL DEFAULT 0;
