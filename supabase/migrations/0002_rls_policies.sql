-- Row Level Security Policies

ALTER TABLE menu_items          ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_packages       ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_package_items  ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations       ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers           ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings            ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking_events      ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE processed_messages  ENABLE ROW LEVEL SECURITY;

-- Menu: publicly readable, service-role writes
CREATE POLICY "menu_items_public_read"     ON menu_items    FOR SELECT USING (true);
CREATE POLICY "menu_items_service_write"   ON menu_items    FOR ALL    USING (auth.role() = 'service_role');
CREATE POLICY "packages_public_read"       ON menu_packages FOR SELECT USING (true);
CREATE POLICY "packages_service_write"     ON menu_packages FOR ALL    USING (auth.role() = 'service_role');
CREATE POLICY "pkg_items_public_read"      ON menu_package_items FOR SELECT USING (true);
CREATE POLICY "pkg_items_service_write"    ON menu_package_items FOR ALL    USING (auth.role() = 'service_role');

-- Bot-only tables: service_role only
CREATE POLICY "conversations_service_only"    ON conversations      FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "processed_messages_svc_only"   ON processed_messages FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "admin_notif_service_only"      ON admin_notifications FOR ALL USING (auth.role() = 'service_role');

-- Customers: service_role full access
CREATE POLICY "customers_service_role" ON customers FOR ALL USING (auth.role() = 'service_role');

-- Bookings: service_role full; authenticated admin can read & update
CREATE POLICY "bookings_service_role"  ON bookings FOR ALL    USING (auth.role() = 'service_role');
CREATE POLICY "bookings_admin_read"    ON bookings FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "bookings_admin_update"  ON bookings FOR UPDATE USING (auth.role() = 'authenticated');

-- Booking events: service_role full
CREATE POLICY "booking_events_service" ON booking_events FOR ALL USING (auth.role() = 'service_role');
