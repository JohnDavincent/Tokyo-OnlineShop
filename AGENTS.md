# Tokyo GO — AI Agent Instructions

- **Architecture & Code Map:** Read [docs/PROJECT_MAP.md](docs/PROJECT_MAP.md) first before modifying backend or frontend code.
- **Frontend UI/Design Rules:** Read [Frontend/tokyogo-frontend/AGENTS.md](Frontend/tokyogo-frontend/AGENTS.md) when working in Next.js.

## Runtime E2E Verification

Use `scripts/verify_store.py` instead of raw `curl` to verify local microservices with minimal token usage. All target URLs are hard-locked to `localhost` / `127.0.0.1` and read credentials from `.env.local` (never commit secrets).

### Prerequisites
- Start the local backend stack (`infra/docker-compose.yml` now sets `SPRING_PROFILES_ACTIVE=local` by default for `user-services`) or launch `UserServices (local)` in IntelliJ / `powershell -File scripts/run_user_local.ps1` so `LocalTestAccountSeeder` seeds `agent.customer@local.test` (`089999000001`) and `agent.admin@local.test`.
- Ensure Python `requests` is installed (`pip install requests`).

### Commands
```bash
# 1. Check all local microservices (discovery, user, product, cart, transaction, payment)
python scripts/verify_store.py health

# 2. Run Customer E2E flow (login -> clear cart -> check product -> add to cart -> checkout -> verify total & stock)
#    Optional: --delivery-method {PICKUP,LOCAL_DELIVERY,OUTSIDE_DELIVERY}, --channel <CODE>, --proof-file <IMAGE_PATH>
python scripts/verify_store.py --as customer flow-customer
python scripts/verify_store.py --as customer flow-customer --product-id <UUID> --qty 2 --delivery-method PICKUP --channel DANA --proof-file <IMAGE_PATH>

# 3. Run Admin E2E flow (login -> create/update test product -> list orders -> approve payment -> verify SUCCESS)
python scripts/verify_store.py --as admin flow-admin
python scripts/verify_store.py --as admin flow-admin --order-id <TRANSACTION_UUID>

# 4. Verify RBAC (customer JWT must receive 403 Forbidden on admin endpoints)
python scripts/verify_store.py --as customer check-rbac
```

All commands output compact JSON to `stdout` and exit `0` on pass or `1` on fail.

### Admin catalog commands

Run against the local HTTP endpoints for `user-services` and `product-services`. Use the admin credentials in `.env.local`. Writes go to the database connected to the running product service.

```powershell
python scripts/verify_store.py --as admin create-brand --name "Contoh Brand"
python scripts/verify_store.py --as admin update-brand --id <BRAND_UUID> --name "Brand Baru"
python scripts/verify_store.py --as admin create-category --name "Makanan Ringan"
python scripts/verify_store.py --as admin create-category --name "Keripik" --parent-id <CATEGORY_UUID>
python scripts/verify_store.py --as admin update-category --id <CATEGORY_UUID> --name "Camilan"
python scripts/verify_store.py --as admin create-product --file product.json
```

Read the UUID from `data.id` in each successful response. Both update commands rename the existing record using its UUID. To create a product, put the parent category UUID in `category` and the exact child category name in `subCategory`. Use a unique product name and SKU.

```json
{
  "name": "Keripik Contoh 130g",
  "sku": "DEMO-KERIPIK-130G",
  "stock": 10,
  "baseWeight": 130,
  "brand": "<BRAND_UUID>",
  "category": "<CATEGORY_UUID>",
  "subCategory": "Keripik",
  "unitList": [{"unit": "pack", "convertQuantity": 1, "basePrice": 15000, "sellPrice": 19000}]
}
```

For product photos, repeat `--image <PATH>` for each JPEG, PNG, or WebP file. Optional metadata `altTexts` follows the same file order.
