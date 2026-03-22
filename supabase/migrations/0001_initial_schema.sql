-- Tandak's Catering Bot — Initial Schema
-- Run: supabase db push

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─────────────────────────────────────────
-- MENU ITEMS
-- ─────────────────────────────────────────
CREATE TABLE menu_items (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name            TEXT NOT NULL,
  category        TEXT NOT NULL CHECK (category IN ('starters','mains','snacks','desserts','drinks')),
  description     TEXT,
  price_per_head  NUMERIC(10, 2) NOT NULL,        -- GBP per person
  min_order_count INTEGER NOT NULL DEFAULT 20,
  is_vegetarian   BOOLEAN NOT NULL DEFAULT true,
  is_vegan        BOOLEAN NOT NULL DEFAULT false,
  contains_gluten BOOLEAN NOT NULL DEFAULT true,
  contains_nuts   BOOLEAN NOT NULL DEFAULT false,
  is_halal        BOOLEAN NOT NULL DEFAULT true,
  is_available    BOOLEAN NOT NULL DEFAULT true,
  sort_order      INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- MENU PACKAGES (bundled selections)
-- ─────────────────────────────────────────
CREATE TABLE menu_packages (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name            TEXT NOT NULL,
  description     TEXT,
  price_per_head  NUMERIC(10, 2) NOT NULL,         -- GBP per person
  min_guests      INTEGER NOT NULL DEFAULT 20,
  max_guests      INTEGER,
  is_available    BOOLEAN NOT NULL DEFAULT true,
  sort_order      INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE menu_package_items (
  package_id      UUID REFERENCES menu_packages(id) ON DELETE CASCADE,
  menu_item_id    UUID REFERENCES menu_items(id) ON DELETE RESTRICT,
  PRIMARY KEY (package_id, menu_item_id)
);

-- ─────────────────────────────────────────
-- CONVERSATIONS (WhatsApp session state)
-- ─────────────────────────────────────────
CREATE TABLE conversations (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  phone_number    TEXT NOT NULL UNIQUE,
  state           TEXT NOT NULL DEFAULT 'INITIAL',
  context         JSONB NOT NULL DEFAULT '{}',
  message_history JSONB NOT NULL DEFAULT '[]',     -- Claude message array
  booking_draft   JSONB,                           -- Partial booking in progress
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at      TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '2 hours'),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_conversations_phone   ON conversations(phone_number);
CREATE INDEX idx_conversations_expires ON conversations(expires_at);
CREATE INDEX idx_conversations_state   ON conversations(state);

-- ─────────────────────────────────────────
-- CUSTOMERS
-- ─────────────────────────────────────────
CREATE TABLE customers (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  phone_number TEXT NOT NULL UNIQUE,
  name         TEXT,
  email        TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_customers_phone ON customers(phone_number);

-- ─────────────────────────────────────────
-- BOOKINGS
-- ─────────────────────────────────────────
CREATE TABLE bookings (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  booking_ref     TEXT NOT NULL UNIQUE,              -- e.g. TAN-2026-0001
  customer_id     UUID NOT NULL REFERENCES customers(id),
  conversation_id UUID REFERENCES conversations(id),

  -- Event details
  event_date      DATE NOT NULL,
  event_time      TIME,
  event_type      TEXT NOT NULL CHECK (event_type IN ('wedding','birthday','corporate','festival','graduation','other')),
  guest_count     INTEGER NOT NULL CHECK (guest_count >= 10),
  venue_address   TEXT NOT NULL,
  venue_city      TEXT NOT NULL DEFAULT 'London',
  special_notes   TEXT,

  -- Dietary requirements
  dietary_requirements TEXT[],                       -- ['halal','vegan','nut_free','gluten_free']

  -- Menu selection
  package_id     UUID REFERENCES menu_packages(id),
  selected_items JSONB,                              -- [{menu_item_id, quantity_per_head}]

  -- Pricing in GBP
  base_amount     NUMERIC(12, 2) NOT NULL,
  vat_amount      NUMERIC(12, 2) NOT NULL DEFAULT 0, -- 20% VAT
  discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_amount    NUMERIC(12, 2) NOT NULL,
  deposit_amount  NUMERIC(12, 2),                    -- 25% advance deposit

  -- Status lifecycle
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','confirmed','deposit_paid','in_preparation','completed','cancelled')),

  cancellation_reason TEXT,
  cancelled_at        TIMESTAMPTZ,
  confirmed_at        TIMESTAMPTZ,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_bookings_customer   ON bookings(customer_id);
CREATE INDEX idx_bookings_event_date ON bookings(event_date);
CREATE INDEX idx_bookings_status     ON bookings(status);
CREATE INDEX idx_bookings_ref        ON bookings(booking_ref);

-- ─────────────────────────────────────────
-- BOOKING EVENTS (audit log)
-- ─────────────────────────────────────────
CREATE TABLE booking_events (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  booking_id   UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  event_type   TEXT NOT NULL,
  payload      JSONB,
  triggered_by TEXT NOT NULL DEFAULT 'bot',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_booking_events_booking ON booking_events(booking_id);

-- ─────────────────────────────────────────
-- ADMIN NOTIFICATIONS
-- ─────────────────────────────────────────
CREATE TABLE admin_notifications (
  id                TEXT PRIMARY KEY,              -- Twilio MessageSid
  booking_id        UUID REFERENCES bookings(id),
  notification_type TEXT NOT NULL,
  message           TEXT NOT NULL,
  sent_to           TEXT[],
  sent_at           TIMESTAMPTZ,
  is_read           BOOLEAN NOT NULL DEFAULT false,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- DEDUPLICATION: processed webhook messages
-- ─────────────────────────────────────────
CREATE TABLE processed_messages (
  message_sid TEXT PRIMARY KEY,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_processed_messages_at ON processed_messages(processed_at);

-- ─────────────────────────────────────────
-- AUTO updated_at TRIGGERS
-- ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_menu_items_updated    BEFORE UPDATE ON menu_items    FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_conversations_updated BEFORE UPDATE ON conversations FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_customers_updated     BEFORE UPDATE ON customers     FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_bookings_updated      BEFORE UPDATE ON bookings      FOR EACH ROW EXECUTE FUNCTION update_updated_at();
