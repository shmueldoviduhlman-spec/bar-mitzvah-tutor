-- Migration 0006: Security, Billing Idempotency & Performance Indexes
-- Strictly additive migration preserving all existing tables and data.

-- Idempotency unique indexes for payment settlement and tutor monthly share ledger (C7)
CREATE UNIQUE INDEX IF NOT EXISTS idx_lesson_payments_payreq_uniq
  ON lesson_payments(payment_request_id)
  WHERE payment_request_id != '';

CREATE UNIQUE INDEX IF NOT EXISTS idx_tutor_earnings_invoice_uniq
  ON tutor_earnings_ledger(stripe_invoice_id)
  WHERE stripe_invoice_id != '';

-- School-scoped billing & guardian indexes for workspace bootstrap (H7)
CREATE INDEX IF NOT EXISTS idx_lesson_payments_school_paid
  ON lesson_payments(school_id, paid_at DESC);

CREATE INDEX IF NOT EXISTS idx_payreq_school_created
  ON payment_requests(school_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_stu_sub_school
  ON student_subscriptions(school_id);

CREATE INDEX IF NOT EXISTS idx_guardians_school
  ON student_guardians(school_id);

-- Student & User ownership/lookup indexes (H7)
CREATE INDEX IF NOT EXISTS idx_students_adult_user
  ON students(adult_user_id);

CREATE INDEX IF NOT EXISTS idx_students_owner_user
  ON students(owner_user_id);

CREATE INDEX IF NOT EXISTS idx_students_activation_token
  ON students(activation_invite_token);

CREATE INDEX IF NOT EXISTS idx_users_email_lower
  ON users(lower(email));

CREATE INDEX IF NOT EXISTS idx_invites_email_lower
  ON user_invites(lower(email));

CREATE INDEX IF NOT EXISTS idx_students_access_code_norm
  ON students(upper(trim(access_code)));

CREATE INDEX IF NOT EXISTS idx_students_parent_connect_norm
  ON students(upper(trim(parent_connect_code)));

CREATE INDEX IF NOT EXISTS idx_schools_join_code_upper
  ON schools(upper(join_code));
