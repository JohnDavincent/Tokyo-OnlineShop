-- Hibernate schema update does not expand existing PostgreSQL CHECK constraints.
BEGIN;
ALTER TABLE IF EXISTS transaction_service.transactions
    DROP CONSTRAINT IF EXISTS transactions_status_check,
    ADD CONSTRAINT transactions_status_check
        CHECK (status IN ('PENDING', 'WAITING_PAYMENT', 'WAITING_CONFIRMATION', 'SUCCESS', 'FAILED', 'EXPIRED'));
COMMIT;
