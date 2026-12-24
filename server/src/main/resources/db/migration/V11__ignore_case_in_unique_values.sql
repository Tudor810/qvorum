CREATE UNIQUE INDEX users_email_ignoring_case
    ON users (LOWER(email));

CREATE UNIQUE INDEX associations_fiscal_code_without_prefix
    ON associations (REGEXP_REPLACE(UPPER(fiscal_code), '^RO', ''));

CREATE UNIQUE INDEX apartments_number_ignoring_case
    ON apartments (association_id, LOWER(number));

CREATE UNIQUE INDEX meters_serial_number_ignoring_case
    ON meters (LOWER(serial_number));
