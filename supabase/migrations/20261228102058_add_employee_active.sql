ALTER TABLE onboarding.employees
  ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT true;
