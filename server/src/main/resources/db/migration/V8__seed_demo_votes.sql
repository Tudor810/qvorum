INSERT INTO votes (association_id, title, description, deadline, validation_threshold, status, created_at)
SELECT a.id, v.title, v.description,
       (NOW() AT TIME ZONE 'UTC') + v.deadline_days * INTERVAL '1 day',
       v.validation_threshold, v.status,
       (NOW() AT TIME ZONE 'UTC') - v.age_days * INTERVAL '1 day'
FROM associations a,
     (VALUES ('Repainting the staircase',
              'The work takes about two weeks and is paid from the repair fund. Which option do you prefer?',
              30, 50, 'ACTIVE', 1),
             ('Bicycle parking in the courtyard',
              'Should we install a covered bicycle rack next to the main entrance?',
              30, 50, 'ACTIVE', 2),
             ('Replacing the intercom',
              'Replace the old intercom with a system that uses access tags.',
              -10, 50, 'APPROVED', 40))
         AS v(title, description, deadline_days, validation_threshold, status, age_days)
WHERE a.fiscal_code = 'RO12345678';

INSERT INTO vote_options (vote_id, text)
SELECT v.id, o.text
FROM votes v
JOIN associations a ON a.id = v.association_id
JOIN (VALUES ('Repainting the staircase', 1, 'Repaint in spring'),
             ('Repainting the staircase', 2, 'Repaint in autumn'),
             ('Repainting the staircase', 3, 'Do not repaint'),
             ('Bicycle parking in the courtyard', 1, 'Yes'),
             ('Bicycle parking in the courtyard', 2, 'No'),
             ('Replacing the intercom', 1, 'For'),
             ('Replacing the intercom', 2, 'Against')) AS o(title, position, text)
  ON o.title = v.title
WHERE a.fiscal_code = 'RO12345678'
ORDER BY v.id, o.position;

INSERT INTO ballots (vote_id, option_id, apartment_id)
SELECT v.id, o.id, ap.id
FROM votes v
JOIN associations a ON a.id = v.association_id
JOIN (VALUES ('Repainting the staircase', '4', 'Repaint in spring'),
             ('Replacing the intercom', '1', 'For'),
             ('Replacing the intercom', '2', 'For'),
             ('Replacing the intercom', '4', 'Against')) AS b(title, apartment_number, option_text)
  ON b.title = v.title
JOIN vote_options o ON o.vote_id = v.id AND o.text = b.option_text
JOIN apartments ap ON ap.association_id = a.id AND ap.number = b.apartment_number
WHERE a.fiscal_code = 'RO12345678';
