-- Postgres helper functions for Tandak's Catering Bot

-- Generate human-readable booking reference: TAN-2026-0001
CREATE OR REPLACE FUNCTION generate_booking_ref()
RETURNS TEXT AS $$
DECLARE
  year_part TEXT;
  seq_num   INTEGER;
BEGIN
  year_part := EXTRACT(YEAR FROM NOW())::TEXT;
  SELECT COALESCE(MAX(CAST(SPLIT_PART(booking_ref, '-', 3) AS INTEGER)), 0) + 1
    INTO seq_num
    FROM bookings
    WHERE booking_ref LIKE 'TAN-' || year_part || '-%';
  RETURN 'TAN-' || year_part || '-' || LPAD(seq_num::TEXT, 4, '0');
END;
$$ LANGUAGE plpgsql;

-- Check date availability
CREATE OR REPLACE FUNCTION check_date_availability(check_date DATE)
RETURNS TABLE (booking_count INTEGER, total_guests INTEGER) AS $$
BEGIN
  RETURN QUERY
  SELECT
    COUNT(*)::INTEGER,
    COALESCE(SUM(guest_count), 0)::INTEGER
  FROM bookings
  WHERE event_date = check_date
    AND status NOT IN ('cancelled');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Atomically try to book a date (checks capacity and returns false if full)
CREATE OR REPLACE FUNCTION try_book_date(
  p_date          DATE,
  p_guest_count   INTEGER,
  p_max_daily     INTEGER DEFAULT 500
)
RETURNS BOOLEAN AS $$
DECLARE
  current_guests INTEGER;
BEGIN
  -- Acquire advisory lock keyed on the date (prevent race conditions)
  PERFORM pg_advisory_xact_lock(
    ('x' || md5(p_date::TEXT))::bit(64)::bigint
  );

  SELECT COALESCE(SUM(guest_count), 0)
    INTO current_guests
    FROM bookings
    WHERE event_date = p_date
      AND status NOT IN ('cancelled');

  IF current_guests + p_guest_count > p_max_daily THEN
    RETURN false;
  END IF;

  RETURN true;
END;
$$ LANGUAGE plpgsql;

-- Expire stale conversations (called by cron trigger)
CREATE OR REPLACE FUNCTION expire_conversations()
RETURNS INTEGER AS $$
DECLARE
  expired_count INTEGER;
BEGIN
  UPDATE conversations
  SET state = 'EXPIRED', updated_at = NOW()
  WHERE expires_at < NOW()
    AND state NOT IN ('EXPIRED', 'COMPLETED');
  GET DIAGNOSTICS expired_count = ROW_COUNT;
  RETURN expired_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Audit log trigger: log booking status changes
CREATE OR REPLACE FUNCTION log_booking_status_change()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO booking_events (booking_id, event_type, payload, triggered_by)
    VALUES (
      NEW.id,
      'status_change',
      jsonb_build_object('from', OLD.status, 'to', NEW.status),
      'system'
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_booking_status_change
  AFTER UPDATE ON bookings
  FOR EACH ROW EXECUTE FUNCTION log_booking_status_change();

-- Clean up old processed_messages records (older than 48 hours)
CREATE OR REPLACE FUNCTION cleanup_processed_messages()
RETURNS INTEGER AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  DELETE FROM processed_messages
  WHERE processed_at < NOW() - INTERVAL '48 hours';
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
