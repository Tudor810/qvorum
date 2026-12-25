ALTER TABLE votes
    ADD COLUMN eligible_apartments INT;

UPDATE votes v
SET eligible_apartments = (SELECT COUNT(*) FROM apartments a WHERE a.association_id = v.association_id)
WHERE v.status <> 'ACTIVE';

CREATE UNIQUE INDEX approval_requests_one_per_vote
    ON approval_requests (vote_id);
