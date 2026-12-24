INSERT INTO users (last_name, first_name, email, password_hash, association_id, apartment_id,
                   must_change_password, email_verified)
SELECT 'Marin', 'Ioana', 'newresident@qvorum.test',
       '$2a$10$PWik5VoO4QDcmO7oEvSUQe9/JsKgXt0H4REOFTrRu2vCbr95DT7PG',
       a.id, ap.id, TRUE, TRUE
FROM associations a
JOIN apartments ap ON ap.association_id = a.id
WHERE a.fiscal_code = 'RO12345678' AND ap.number = '3'
ON CONFLICT DO NOTHING;

INSERT INTO user_roles (user_id, role)
SELECT id, 'RESIDENT' FROM users WHERE email = 'newresident@qvorum.test'
ON CONFLICT DO NOTHING;
