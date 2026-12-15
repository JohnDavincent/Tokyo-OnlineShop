-- Hibernate schema update does not expand existing PostgreSQL CHECK constraints.
BEGIN;
ALTER TABLE IF EXISTS payment_service.payments
    DROP CONSTRAINT IF EXISTS payments_method_check,
    ADD CONSTRAINT payments_method_check
        CHECK (method IN ('BANK_TRANSFER', 'QRIS', 'E_WALLET', 'COD', 'TOKYO_POINT'));
COMMIT;
