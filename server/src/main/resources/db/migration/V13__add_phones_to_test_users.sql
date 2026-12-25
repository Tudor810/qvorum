UPDATE users u
SET phone = test_user.phone
FROM (VALUES ('admin@qvorum.test', '+40 700 000 001'),
             ('resident@qvorum.test', '+40 700 000 002'),
             ('president@qvorum.test', '+40 700 000 003'),
             ('newresident@qvorum.test', '+40 700 000 004')) AS test_user(email, phone)
WHERE u.email = test_user.email
  AND u.phone IS NULL;
