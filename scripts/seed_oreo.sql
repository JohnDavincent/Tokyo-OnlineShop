-- Test data: 13 products, 3 Oreo groups. Safe to run more than once.
BEGIN;
SET LOCAL search_path = product_service;

-- Does nothing if you already added these columns.
ALTER TABLE products
    ADD COLUMN IF NOT EXISTS product_group_id uuid REFERENCES product_groups(id),
    ADD COLUMN IF NOT EXISTS variant_name varchar(255);

INSERT INTO product_groups (id, group_name, slug, created_at) VALUES
    (gen_random_uuid(), 'Oreo Biskuit',   'oreo-biskuit',   now()),
    (gen_random_uuid(), 'Oreo Wafer',     'oreo-wafer',     now()),
    (gen_random_uuid(), 'Oreo Soft Cake', 'oreo-soft-cake', now())
ON CONFLICT (slug) DO NOTHING;

INSERT INTO brands (id, brand_name, slug, status, created_at) VALUES
    (gen_random_uuid(), 'Oreo',    'oreo',    'AVAILABLE', now()),
    (gen_random_uuid(), 'Lolypop', 'lolypop', 'AVAILABLE', now())
ON CONFLICT (slug) DO NOTHING;

-- cost = price you pay per unit, box_qty/box_price = the "dus" price
CREATE TEMP TABLE seed ON COMMIT DROP AS
SELECT * FROM (VALUES
    ('SEED-2964', 'Oreo Banana Edisi Pokemon 119gr',               'oreo-biskuit',   'Banana Edisi Pokemon 119gr',          119, 'pcs',   11000,  8979.15, 24,   228000, 'seed-1526.jpg'),
    ('SEED-2965', 'Oreo Cup Mini [All Varian] 61gr',               'oreo-biskuit',   'Cup Mini 61gr',                        61, 'pcs',    9000,  7208.31, 12,    95000, 'seed-1527.jpg'),
    ('SEED-2966', 'Oreo Lup 3000 27.6gr [Edisi Pokemon] (isi 12)', 'oreo-biskuit',   'Lup 3000 Edisi Pokemon 27.6gr isi 12', 28, 'pcs',   24000, 22016.67, NULL,   NULL, 'seed-1528.jpg'),
    ('SEED-2967', 'Oreo Lup 3000 37gr [All Varian] (isi 12)',      'oreo-biskuit',   'Lup 3000 37gr isi 12',                 37, 'pcs',   24000, 22017.00, 12,   274000, 'seed-1528.jpg'),
    ('SEED-2968', 'Oreo Mini Box 20gr (isi 10 bks)',               'oreo-biskuit',   'Mini Box 20gr isi 10',                 20, 'pcs',   20000, 17983.20, 6,    116000, 'seed-1529.jpg'),
    ('SEED-2969', 'Oreo Pouch 120gr +18gr [All Varian] (isi 12)',  'oreo-biskuit',   'Pouch 120gr +18gr isi 12',            120, 'pack', 108000,     NULL, NULL,   NULL, 'seed-1530.jpg'),
    ('SEED-2970', 'Oreo Pouch 58.4gr [All Varian]',                'oreo-biskuit',   'Pouch 58.4gr',                         58, 'pcs',    9000,  7800.00, 24,   205000, 'seed-1530.jpg'),
    ('SEED-2971', 'Oreo Red Marshmallow 110.4gr',                  'oreo-biskuit',   'Red Marshmallow 110.4gr',             110, 'pcs',   11000,  9333.32, 12,   120000, 'seed-1531.jpg'),
    ('SEED-2974', 'Oreo 110gr [All Varian]',                       'oreo-biskuit',   'Reguler 110gr',                       110, 'pcs',   10000,  8687.59, 12,   115000, 'seed-1534.jpg'),
    ('SEED-2975', 'Oreo Mini 61.2gr [All Varian]',                 'oreo-biskuit',   'Mini 61.2gr',                          61, 'pcs',    7000,  5658.30, 12,    76000, 'seed-1535.jpg'),
    ('SEED-2973', 'Oreo Vanila Wafer 117gr',                       'oreo-wafer',     'Vanila 117gr',                        117, 'pcs',   10000,  7770.81, 12,   100000, 'seed-1533.jpg'),
    ('SEED-2972', 'Oreo Soft Cake 19.2gr Extra 20% (isi 12)',      'oreo-soft-cake', 'Soft Cake 19.2gr isi 12',              19, 'pcs',   25000, 21700.00, 12,   275000, 'seed-1532.jpg'),
    ('SEED-2220', 'Lolypop Candy Oreo (isi 30)',                   NULL,             NULL,                                 NULL, 'pcs',   28000, 26188.00, NULL,   NULL, 'seed-1066.jpg')
) AS v(sku, name, group_slug, variant, weight, unit, price, cost, box_qty, box_price, image);

INSERT INTO products (id, product_name, sku, stock, base_wight_unit, base_unit, is_featured_page, product_status,
                      total_sold, is_hot, is_flash_sale, brands_id, categories_id, product_group_id, variant_name, created_at)
SELECT gen_random_uuid(), s.name, s.sku, 100, s.weight, 'Pcs', false, 'AVAILABLE',
       0, false, false, b.id, c.id, g.id, s.variant, now()
FROM seed s
JOIN brands b ON b.slug = CASE WHEN s.group_slug IS NULL THEN 'lolypop' ELSE 'oreo' END
JOIN categories m ON m.category_name = 'Makanan' AND m.parent_category IS NULL
JOIN categories c ON c.parent_category = m.id
                 AND c.category_name = CASE WHEN s.group_slug IS NULL THEN 'Permen' ELSE 'Snack' END
LEFT JOIN product_groups g ON g.slug = s.group_slug
WHERE NOT EXISTS (SELECT 1 FROM products p WHERE p.sku = s.sku OR p.product_name = s.name);

INSERT INTO product_units (id, products, product_unit, convert_quantity, product_base_unit_price,
                           product_sell_unit_price, status, created_at)
SELECT gen_random_uuid(), p.id, u.unit, u.qty, u.cost, u.price, 'AVAILABLE', now()
FROM seed s
JOIN products p ON p.sku = s.sku
CROSS JOIN LATERAL (VALUES
    (s.unit, 1, s.cost, s.price),
    ('box', s.box_qty, s.cost * s.box_qty, s.box_price)
) AS u(unit, qty, cost, price)
WHERE u.price IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM product_units x WHERE x.products = p.id AND x.product_unit = u.unit);

INSERT INTO product_images (id, products_id, url, alt_text, is_primary)
SELECT gen_random_uuid(), p.id, '/images/products/' || s.image, s.name, true
FROM seed s
JOIN products p ON p.sku = s.sku
WHERE NOT EXISTS (SELECT 1 FROM product_images i WHERE i.products_id = p.id);

COMMIT;

-- Check: expect oreo-biskuit 10, oreo-soft-cake 1, oreo-wafer 1, (no group) 1
SELECT coalesce(g.slug, '(no group)') AS product_group, count(*) AS products
FROM product_service.products p
LEFT JOIN product_service.product_groups g ON g.id = p.product_group_id
WHERE p.sku LIKE 'SEED-%'
GROUP BY 1 ORDER BY 1;
