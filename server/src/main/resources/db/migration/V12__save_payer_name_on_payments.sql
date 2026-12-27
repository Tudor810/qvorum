ALTER TABLE payments
    ADD COLUMN payer_name VARCHAR(201);

UPDATE payments p
SET payer_name = COALESCE(
        (SELECT u.first_name || ' ' || u.last_name FROM users u WHERE u.apartment_id = ap.id),
        'Apartment ' || ap.number)
FROM bill_items bi
JOIN apartments ap ON ap.id = bi.apartment_id
WHERE bi.id = p.bill_item_id;

ALTER TABLE payments
    ALTER COLUMN payer_name SET NOT NULL;
