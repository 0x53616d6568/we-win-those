ALTER TABLE martyrs
 ADD COLUMN father_name_ar text NOT NULL DEFAULT '',
 ADD COLUMN father_name_fr text NOT NULL DEFAULT '',
 ADD COLUMN official_number integer CHECK (official_number > 0),
 ADD COLUMN marital_status text NOT NULL DEFAULT '' CHECK (marital_status IN ('', 'single', 'married', 'divorced', 'widowed'));
