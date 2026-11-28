-- Google (agenda e Gmail) de cada pessoa: o refresh token, cifrado, e a conta ligada.
ALTER TABLE assistentes ADD COLUMN IF NOT EXISTS google_refresh TEXT;
ALTER TABLE assistentes ADD COLUMN IF NOT EXISTS google_email TEXT;
