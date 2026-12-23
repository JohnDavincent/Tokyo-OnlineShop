-- Makes the four 110gr Oreo flavours one product group, so each shows only the other three as variants.
-- The other Oreo biscuits leave "oreo-biskuit" and show no variants. Safe to run more than once.
BEGIN;
SET LOCAL search_path = product_service;

INSERT INTO product_groups (id, group_name, slug, created_at)
VALUES (gen_random_uuid(), 'Oreo 110gr', 'oreo-110gr', now())
ON CONFLICT (slug) DO NOTHING;

UPDATE products p
SET product_group_id = g.id,
    variant_name = v.variant
FROM product_groups g,
     (VALUES
         ('SEED-2974-ORI', 'Original'),
         ('SEED-2974-COK', 'Chocolate'),
         ('SEED-2974-RED', 'Red Velvet'),
         ('SEED-2974-STR', 'Strawberry')
         -- To add Red Marshmallow 110.4gr as a fifth variant, remove the "--" on the next line
         -- , ('SEED-2971', 'Red Marshmallow')
     ) AS v(sku, variant)
WHERE g.slug = 'oreo-110gr'
  AND p.sku = v.sku;

-- Different sizes and packs are not variants of each other.
UPDATE products
SET product_group_id = NULL
WHERE product_group_id = (SELECT id FROM product_groups WHERE slug = 'oreo-biskuit');

-- Cancel everything if one of the four products was not found.
DO $$
BEGIN
    IF (SELECT count(*) FROM products p JOIN product_groups g ON g.id = p.product_group_id
        WHERE g.slug = 'oreo-110gr') < 4 THEN
        RAISE EXCEPTION 'Nothing changed: fewer than 4 Oreo 110gr products were found.';
    END IF;
END $$;

COMMIT;

-- Check: the four flavours show oreo-110gr, the other biscuits show (no group).
SELECT p.product_name, coalesce(g.slug, '(no group)') AS product_group, p.variant_name
FROM product_service.products p
LEFT JOIN product_service.product_groups g ON g.id = p.product_group_id
WHERE p.sku LIKE 'SEED-%'
ORDER BY 2 DESC, 1;
