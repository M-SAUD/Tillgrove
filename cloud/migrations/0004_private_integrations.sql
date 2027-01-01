CREATE TABLE google_test_accounts (
  issuer TEXT NOT NULL,
  subject TEXT NOT NULL,
  account_id TEXT NOT NULL UNIQUE REFERENCES accounts(id) ON DELETE CASCADE,
  PRIMARY KEY (issuer, subject)
);
CREATE TABLE oauth_requests (
  id TEXT PRIMARY KEY, verifier TEXT NOT NULL, challenge TEXT NOT NULL,
  state TEXT NOT NULL, expires_at INTEGER NOT NULL
);
CREATE INDEX oauth_requests_expiry ON oauth_requests(expires_at);
CREATE TABLE creem_test_orders (
  account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  request_id TEXT NOT NULL UNIQUE, checkout_id TEXT UNIQUE, subscription_id TEXT UNIQUE, revision INTEGER NOT NULL DEFAULT 0, entitled_until INTEGER NOT NULL DEFAULT 0
);

CREATE TRIGGER update_creem_test_access AFTER UPDATE OF entitled_until ON creem_test_orders
BEGIN
  UPDATE accounts SET active = (NEW.entitled_until > 0),
    plan = CASE WHEN NEW.entitled_until > 0 THEN 'individual' ELSE 'none' END
    WHERE id=NEW.account_id AND approved=1 AND deleting_at IS NULL AND plan<>'business';
END;
