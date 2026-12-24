CREATE TEMPORARY TABLE demo_costs (
    id           SERIAL,
    months_ago   INT,
    category     VARCHAR(30),
    supplier     VARCHAR(150),
    split_method VARCHAR(20),
    amounts      BIGINT[]
) ON COMMIT DROP;

INSERT INTO demo_costs (months_ago, category, supplier, split_method, amounts) VALUES
    (4, 'Cold water', 'Compania de Apa Somes', 'CONSUMPTION', '{6420, 7100, 3900, 5280}'),
    (3, 'Cold water', 'Compania de Apa Somes', 'CONSUMPTION', '{6732, 7025, 4100, 5543}'),
    (2, 'Cold water', 'Compania de Apa Somes', 'CONSUMPTION', '{6996, 7210, 3850, 5344}'),
    (1, 'Cold water', 'Compania de Apa Somes', 'CONSUMPTION', '{7062, 7345, 4020, 5573}');

INSERT INTO demo_costs (months_ago, category, supplier, split_method, amounts)
SELECT months_ago, cost.category, cost.supplier, cost.split_method, cost.amounts::BIGINT[]
FROM generate_series(1, 4) AS months_ago,
     (VALUES ('Waste collection', 'Salubritate Cluj', 'OCCUPANTS', '{4000, 6000, 2000, 4000}'),
             ('Common area electricity', 'Electrica Furnizare', 'OCCUPANTS', '{1600, 2400, 800, 1600}'),
             ('Cleaning', 'Clean House', 'SHARE', '{3250, 3250, 3000, 3000}'),
             ('Repair fund', 'Asociatia de Proprietari Bloc M3', 'SHARE', '{5200, 5200, 4800, 4800}'))
         AS cost(category, supplier, split_method, amounts);

CREATE TEMPORARY TABLE demo_months ON COMMIT DROP AS
SELECT a.id AS association_id,
       months_ago,
       (date_trunc('month', NOW() AT TIME ZONE 'UTC') - months_ago * INTERVAL '1 month')::DATE AS month,
       (date_trunc('month', NOW() AT TIME ZONE 'UTC') - (months_ago - 1) * INTERVAL '1 month')::DATE AS next_month
FROM associations a, generate_series(1, 4) AS months_ago
WHERE a.fiscal_code = 'RO12345678';

INSERT INTO invoices (association_id, supplier, number, issue_date, month, category, amount, split_method, status)
SELECT m.association_id, c.supplier, 'DEMO-' || c.id, m.next_month, m.month, c.category,
       (SELECT SUM(amount) FROM unnest(c.amounts) AS amount), c.split_method, 'VALID'
FROM demo_costs c
JOIN demo_months m ON m.months_ago = c.months_ago
ORDER BY c.id;

INSERT INTO maintenance_bills (association_id, month, status, due_date, published_at)
SELECT association_id, month, 'PUBLISHED', next_month + 19,
       LEAST(next_month + 4 + TIME '09:00', NOW() AT TIME ZONE 'UTC')
FROM demo_months
ORDER BY month;

WITH own_costs AS (
    SELECT ap.id AS apartment_id,
           SUM(c.amounts[ap.number::INT]) FILTER (WHERE c.months_ago = 4) AS four_months_ago,
           SUM(c.amounts[ap.number::INT]) FILTER (WHERE c.months_ago = 3) AS three_months_ago,
           SUM(c.amounts[ap.number::INT]) FILTER (WHERE c.months_ago = 2) AS two_months_ago,
           SUM(c.amounts[ap.number::INT]) FILTER (WHERE c.months_ago = 1) AS last_month
    FROM apartments ap
    JOIN associations a ON a.id = ap.association_id
    CROSS JOIN demo_costs c
    WHERE a.fiscal_code = 'RO12345678' AND ap.number IN ('1', '2', '3', '4')
    GROUP BY ap.id
), amounts AS (
    SELECT apartment_id, 4 AS months_ago, four_months_ago AS own, 0 AS arrears, 0 AS penalties, 'PAID' AS status
    FROM own_costs
    UNION ALL
    SELECT apartment_id, 3, three_months_ago, 0, 0, 'UNPAID' FROM own_costs
    UNION ALL
    SELECT apartment_id, 2, two_months_ago, three_months_ago, 0, 'UNPAID' FROM own_costs
    UNION ALL
    SELECT apartment_id, 1, last_month, three_months_ago + two_months_ago,
           ROUND(three_months_ago * 0.002 * 16), 'UNPAID'
    FROM own_costs
)
INSERT INTO bill_items (bill_id, apartment_id, arrears, penalties, total, status)
SELECT b.id, x.apartment_id, x.arrears, x.penalties, x.own + x.arrears + x.penalties, x.status
FROM amounts x
JOIN demo_months m ON m.months_ago = x.months_ago
JOIN maintenance_bills b ON b.association_id = m.association_id AND b.month = m.month
ORDER BY b.month, x.apartment_id;

INSERT INTO bill_lines (bill_item_id, invoice_id, amount)
SELECT bi.id, i.id, c.amounts[ap.number::INT]
FROM demo_costs c
JOIN demo_months m ON m.months_ago = c.months_ago
JOIN invoices i ON i.association_id = m.association_id AND i.number = 'DEMO-' || c.id
JOIN maintenance_bills b ON b.association_id = m.association_id AND b.month = m.month
JOIN bill_items bi ON bi.bill_id = b.id
JOIN apartments ap ON ap.id = bi.apartment_id
ORDER BY bi.id, i.id;

INSERT INTO payments (bill_item_id, amount, method, status)
SELECT bi.id, bi.total, 'CARD', 'FAILED'
FROM bill_items bi
JOIN maintenance_bills b ON b.id = bi.bill_id
JOIN demo_months m ON m.association_id = b.association_id AND m.month = b.month AND m.months_ago = 4
JOIN apartments ap ON ap.id = bi.apartment_id AND ap.number = '1';

INSERT INTO payments (bill_item_id, amount, method, status, receipt_number, paid_at)
SELECT bi.id, bi.total, 'CASH', 'SUCCEEDED', 'DEMO-' || ap.number, m.next_month + 17 + TIME '10:15'
FROM bill_items bi
JOIN maintenance_bills b ON b.id = bi.bill_id
JOIN demo_months m ON m.association_id = b.association_id AND m.month = b.month AND m.months_ago = 4
JOIN apartments ap ON ap.id = bi.apartment_id
ORDER BY ap.number;
