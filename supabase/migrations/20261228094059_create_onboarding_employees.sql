CREATE SCHEMA IF NOT EXISTS onboarding;

CREATE TABLE onboarding.employees (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  submission_id uuid NOT NULL UNIQUE,
  full_name varchar(150) NOT NULL CHECK (length(btrim(full_name)) > 0),
  nickname varchar(80) NOT NULL CHECK (length(btrim(nickname)) > 0),
  phone varchar(30) NOT NULL CHECK (length(btrim(phone)) > 0),
  branch varchar(150) NOT NULL CHECK (length(btrim(branch)) > 0),
  area varchar(120) NOT NULL CHECK (length(btrim(area)) > 0),
  area_contact varchar(150) NOT NULL CHECK (length(btrim(area_contact)) > 0),
  area_phone varchar(30) NOT NULL CHECK (length(btrim(area_phone)) > 0),
  storefront_address varchar(500) NOT NULL CHECK (length(btrim(storefront_address)) > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE onboarding.employees ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE onboarding.employees FROM PUBLIC, anon, authenticated;
