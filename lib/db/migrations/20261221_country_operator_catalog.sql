-- Canonical country/operator metadata for the fee grid, deposits, and withdrawals.
CREATE TABLE IF NOT EXISTS country_operator_catalog (
  country_code VARCHAR(2) NOT NULL PRIMARY KEY,
  country_name VARCHAR(120) NOT NULL,
  flag VARCHAR(16) NOT NULL,
  dial_code VARCHAR(8) NOT NULL,
  currency VARCHAR(8) NOT NULL,
  minimum_amount INT NOT NULL,
  operators JSON NOT NULL,
  sort_order INT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  INDEX country_operator_catalog_active_order_idx (is_active, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO country_operator_catalog
  (country_code, country_name, flag, dial_code, currency, minimum_amount, operators, sort_order, is_active)
VALUES
  ('BJ', 'Bénin', '🇧🇯', '+229', 'XOF', 50, JSON_ARRAY(JSON_OBJECT('code','MTN','name','MTN Mobile Money','sortOrder',0), JSON_OBJECT('code','MOOV','name','Moov Money','sortOrder',1), JSON_OBJECT('code','CELTIIS','name','Celtiis','sortOrder',2), JSON_OBJECT('code','CORIS','name','Coris Money','sortOrder',3)), 0, TRUE),
  ('BF', 'Burkina Faso', '🇧🇫', '+226', 'XOF', 50, JSON_ARRAY(JSON_OBJECT('code','ORANGE','name','Orange Money','sortOrder',0), JSON_OBJECT('code','MOOV','name','Moov Money','sortOrder',1), JSON_OBJECT('code','WAVE','name','Wave','sortOrder',2), JSON_OBJECT('code','CORIS','name','Coris Money','sortOrder',3), JSON_OBJECT('code','WLIGDICASH','name','Wallet LigdiCash','sortOrder',4)), 1, TRUE),
  ('CM', 'Cameroun', '🇨🇲', '+237', 'XAF', 50, JSON_ARRAY(JSON_OBJECT('code','MTN','name','MTN Mobile Money','sortOrder',0), JSON_OBJECT('code','ORANGE','name','Orange Money','sortOrder',1)), 2, TRUE),
  ('CD', 'Congo (RDC)', '🇨🇩', '+243', 'CDF', 50, JSON_ARRAY(JSON_OBJECT('code','VODACOM','name','M-Pesa (Vodacom)','sortOrder',0), JSON_OBJECT('code','AIRTEL','name','Airtel Money','sortOrder',1), JSON_OBJECT('code','ORANGE','name','Orange Money','sortOrder',2), JSON_OBJECT('code','AFRICELL','name','Africell Money','sortOrder',3), JSON_OBJECT('code','MTN','name','MTN Mobile Money','sortOrder',4), JSON_OBJECT('code','MPESA','name','M-Pesa','sortOrder',5), JSON_OBJECT('code','AFRIMONEY','name','Afrimoney','sortOrder',6)), 3, TRUE),
  ('CG', 'Congo-Brazzaville', '🇨🇬', '+242', 'XAF', 50, JSON_ARRAY(JSON_OBJECT('code','MTN','name','MTN Mobile Money','sortOrder',0), JSON_OBJECT('code','AIRTEL','name','Airtel Money','sortOrder',1)), 4, TRUE),
  ('CF', 'République centrafricaine', '🇨🇫', '+236', 'XAF', 50, JSON_ARRAY(JSON_OBJECT('code','ORANGE','name','Orange Money','sortOrder',0), JSON_OBJECT('code','TELECEL','name','Telecel Cash','sortOrder',1)), 5, TRUE),
  ('CI', 'Côte d''Ivoire', '🇨🇮', '+225', 'XOF', 50, JSON_ARRAY(JSON_OBJECT('code','MTN','name','MTN Mobile Money','sortOrder',0), JSON_OBJECT('code','ORANGE','name','Orange Money','sortOrder',1), JSON_OBJECT('code','MOOV','name','Moov Money','sortOrder',2), JSON_OBJECT('code','WAVE','name','Wave','sortOrder',3), JSON_OBJECT('code','DJAMO','name','Djamo','sortOrder',4)), 6, TRUE),
  ('GA', 'Gabon', '🇬🇦', '+241', 'XAF', 50, JSON_ARRAY(JSON_OBJECT('code','AIRTEL','name','Airtel Money','sortOrder',0), JSON_OBJECT('code','MTN','name','MTN Mobile Money','sortOrder',1), JSON_OBJECT('code','MOOV','name','Moov Money','sortOrder',2)), 7, TRUE),
  ('GM', 'Gambie', '🇬🇲', '+220', 'GMD', 50, JSON_ARRAY(JSON_OBJECT('code','AFRICELL','name','Africell Money','sortOrder',0), JSON_OBJECT('code','QMONEY','name','QMoney','sortOrder',1), JSON_OBJECT('code','AFRIMONEY','name','Afrimoney','sortOrder',2), JSON_OBJECT('code','WAVE','name','Wave','sortOrder',3)), 8, TRUE),
  ('GH', 'Ghana', '🇬🇭', '+233', 'GHS', 50, JSON_ARRAY(JSON_OBJECT('code','MTN','name','MTN Mobile Money','sortOrder',0), JSON_OBJECT('code','AIRTEL','name','Airtel Money','sortOrder',1), JSON_OBJECT('code','VODAFONE','name','Vodafone Cash','sortOrder',2), JSON_OBJECT('code','TELECEL','name','Telecel Cash','sortOrder',3)), 9, TRUE),
  ('GN', 'Guinée Conakry', '🇬🇳', '+224', 'GNF', 50, JSON_ARRAY(JSON_OBJECT('code','MTN','name','MTN Mobile Money','sortOrder',0), JSON_OBJECT('code','ORANGE','name','Orange Money','sortOrder',1), JSON_OBJECT('code','CELLCOM','name','Cellcom Money','sortOrder',2), JSON_OBJECT('code','AIRTEL','name','Airtel Money','sortOrder',3)), 10, TRUE),
  ('KE', 'Kenya', '🇰🇪', '+254', 'KES', 50, JSON_ARRAY(JSON_OBJECT('code','AIRTEL','name','Airtel Money','sortOrder',0), JSON_OBJECT('code','MPESA','name','M-Pesa','sortOrder',1), JSON_OBJECT('code','TKASH','name','T-Kash','sortOrder',2)), 11, TRUE),
  ('ML', 'Mali', '🇲🇱', '+223', 'XOF', 50, JSON_ARRAY(JSON_OBJECT('code','ORANGE','name','Orange Money','sortOrder',0), JSON_OBJECT('code','MOOV','name','Moov Money','sortOrder',1), JSON_OBJECT('code','WAVE','name','Wave','sortOrder',2)), 12, TRUE),
  ('MZ', 'Mozambique', '🇲🇿', '+258', 'MZN', 50, JSON_ARRAY(JSON_OBJECT('code','MPESA','name','M-Pesa','sortOrder',0), JSON_OBJECT('code','EMOLA','name','e-Mola','sortOrder',1)), 13, TRUE),
  ('NE', 'Niger', '🇳🇪', '+227', 'XOF', 50, JSON_ARRAY(JSON_OBJECT('code','AIRTEL','name','Airtel Money','sortOrder',0), JSON_OBJECT('code','MOOV','name','Moov Money','sortOrder',1)), 14, TRUE),
  ('NG', 'Nigeria', '🇳🇬', '+234', 'NGN', 100, JSON_ARRAY(JSON_OBJECT('code','BANK_TRANSFER','name','Virement bancaire','sortOrder',0)), 15, TRUE),
  ('RW', 'Rwanda', '🇷🇼', '+250', 'RWF', 50, JSON_ARRAY(JSON_OBJECT('code','MTN','name','MTN Mobile Money','sortOrder',0), JSON_OBJECT('code','AIRTEL','name','Airtel Money','sortOrder',1)), 16, TRUE),
  ('SN', 'Sénégal', '🇸🇳', '+221', 'XOF', 50, JSON_ARRAY(JSON_OBJECT('code','ORANGE','name','Orange Money','sortOrder',0), JSON_OBJECT('code','FREE','name','Free Money','sortOrder',1), JSON_OBJECT('code','EXPRESSO','name','Expresso Money','sortOrder',2), JSON_OBJECT('code','WAVE','name','Wave','sortOrder',3), JSON_OBJECT('code','DJAMO','name','Djamo','sortOrder',4), JSON_OBJECT('code','YAS','name','Yas','sortOrder',5), JSON_OBJECT('code','MIX','name','Mix','sortOrder',6)), 17, TRUE),
  ('SL', 'Sierra Leone', '🇸🇱', '+232', 'XAF', 50, JSON_ARRAY(JSON_OBJECT('code','ORANGE','name','Orange Money','sortOrder',0), JSON_OBJECT('code','AFRICELL','name','Africell Money','sortOrder',1)), 18, TRUE),
  ('TD', 'Tchad', '🇹🇩', '+235', 'XAF', 50, JSON_ARRAY(JSON_OBJECT('code','AIRTEL','name','Airtel Money','sortOrder',0), JSON_OBJECT('code','MOOV','name','Moov Money','sortOrder',1)), 19, TRUE),
  ('TG', 'Togo', '🇹🇬', '+228', 'XOF', 50, JSON_ARRAY(JSON_OBJECT('code','TOGOCEL','name','T-Money (Togocel)','sortOrder',0), JSON_OBJECT('code','MOOV','name','Moov Money','sortOrder',1), JSON_OBJECT('code','TMONEY','name','T-Money','sortOrder',2), JSON_OBJECT('code','TOGOCOM','name','Togocom','sortOrder',3), JSON_OBJECT('code','CELTIIS','name','Celtiis','sortOrder',4)), 20, TRUE),
  ('TZ', 'Tanzanie', '🇹🇿', '+255', 'TZS', 50, JSON_ARRAY(JSON_OBJECT('code','AIRTEL','name','Airtel Money','sortOrder',0), JSON_OBJECT('code','MPESA','name','M-Pesa','sortOrder',1), JSON_OBJECT('code','TTCL','name','TTCL Pesa','sortOrder',2), JSON_OBJECT('code','TIGO_PESA','name','Tigo Pesa','sortOrder',3), JSON_OBJECT('code','EZY_PESA','name','Ezy Pesa','sortOrder',4), JSON_OBJECT('code','HALO_PESA','name','Halo Pesa','sortOrder',5), JSON_OBJECT('code','VOD','name','Vodacom Money','sortOrder',6), JSON_OBJECT('code','TIGO','name','Tigo Pesa','sortOrder',7)), 21, TRUE),
  ('UG', 'Ouganda', '🇺🇬', '+256', 'UGX', 50, JSON_ARRAY(JSON_OBJECT('code','MTN','name','MTN Mobile Money','sortOrder',0), JSON_OBJECT('code','AIRTEL','name','Airtel Money','sortOrder',1)), 22, TRUE),
  ('ZM', 'Zambie', '🇿🇲', '+260', 'ZMW', 50, JSON_ARRAY(JSON_OBJECT('code','MTN','name','MTN Mobile Money','sortOrder',0), JSON_OBJECT('code','AIRTEL','name','Airtel Money','sortOrder',1), JSON_OBJECT('code','ZAMTEL','name','Zamtel Money','sortOrder',2)), 23, TRUE);
