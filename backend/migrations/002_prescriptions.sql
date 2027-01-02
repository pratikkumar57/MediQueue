CREATE TABLE IF NOT EXISTS prescriptions (
  id UUID PRIMARY KEY,
  patient_name TEXT NOT NULL,
  doctor_name TEXT,
  hospital_id TEXT,
  raw_text TEXT,
  notes TEXT,
  confidence NUMERIC(4,2) DEFAULT 0.85,
  reviewed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS prescription_items (
  id UUID PRIMARY KEY,
  prescription_id UUID NOT NULL REFERENCES prescriptions(id) ON DELETE CASCADE,
  medicine_name TEXT NOT NULL,
  dosage TEXT,
  frequency TEXT,
  duration TEXT,
  instructions TEXT
);
