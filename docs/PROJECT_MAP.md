# Tokyo GO Online Shop — Project Map & Agent Context

> **Purpose:** Primary architectural memory and code map for AI coding agents working on **Tokyo GO** (`Tokyo-OnlineShop`), a multi-unit online grocery/retail store targeting production readiness.
> **Stack:** Java 21 · Spring Boot `4.0.5` · Spring Cloud `2025.1.1` (Eureka + OpenFeign) · PostgreSQL 16 (schema-per-service) · Apache Kafka `3.9.0` · Next.js `16.2.3` (App Router) · React 19 · TypeScript · Tailwind CSS v4.

---

## 1. Project Goals, Roles & Main E-Commerce Flows

### Core Intent
Tokyo GO is an online retail/grocery platform supporting **multi-unit product pricing** (e.g., Piece / Pack / Box via `ProductUnit`), customer phone+PIN accounts, saved shipping addresses, server-side shopping carts, order checkout, **manual payment verification** (customer confirms transfer -> admin approves/rejects in inbox), and an admin operations panel (catalog, flash sales, vouchers, orders, payments).

### User Roles & Auth Model
| Role | Principal (`JWT sub`) | Authorities | Storage (FE) | Capabilities |
|---|---|---|---|---|
| **Guest** | Anonymous | None | None | Browse `/`, `/product/category`, `/product/[id]`; register (`/register`); login (`/login`). |
| **Customer** | `userId` (UUID) | `ROLE_USER`, `MEMBERSHIP_<TIER>` | `localStorage.token`, `localStorage.refreshToken`, `sessionStorage.user` | Manage profile & addresses, cart CRUD, checkout, select/confirm manual payment, view own orders. |
| **Admin** | `email` (String) | `ROLE_ADMIN` | `localStorage.adminToken`, `localStorage.adminEmail` | Manage categories/brands/products/flash-sales/vouchers, view all transactions, approve/reject payments. |

### End-to-End Main User Flows

1. **Registration, Login & Session Handling**
<<<<<<< Updated upstream
   - **Register:** `POST /tokyo/request-otp` (3-min TTL; sent by Supabase Auth via `SupabaseOtpClient` when `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` are set, otherwise a BCrypt-hashed code logged via `LoggingOtpSender`) -> `POST /tokyo/verify-otp` (max 3 attempts) -> `POST /tokyo/register` (creates `UserEntity` with BCrypt PIN hash).
=======
   - **Register:** `POST /tokyo/register` with name, phone (`08...`, 10-13 digits), 6-digit PIN, and matching `confirmationPin` (creates `UserEntity` with BCrypt PIN hash; existing phone -> `409`). No OTP is required, so `phoneVerifiedAt` stays null. `/tokyo/request-otp` and `/tokyo/verify-otp` still exist but registration does not use them.
>>>>>>> Stashed changes
   - **Login:** `POST /tokyo/api-auth/login` (phone + 6-digit PIN) -> returns `accessToken` (30 min, HMAC-SHA JWT) + `refreshToken` (7 days, SHA-256 hashed in `refresh_token`). FE follows with `GET /tokyo/api-auth/me` and caches profile in `sessionStorage["user"]`.
   - **Refresh / Logout:** `authFetch.ts` automatically deduplicates refresh on `401`/`403` via `POST /tokyo/api-auth/refresh` (rotates token) and retries once. Logout calls `POST /tokyo/api-auth/delete` and clears storage.
   - **Admin Auth:** `POST /tokyo/group/ad-min/login` (email + password) -> returns `accessToken` only (no refresh token). `adminFetch.ts` clears storage on `401`/`403`.
   - **Validation Split:** `user-services` checks DB on every JWT request (admin lock/suspend check; user lookup). Downstream services (`product`, `cart`, `transaction`, `payment`) validate JWTs **statelessly** via `Backend/common/.../security/JwtAuthenticationFilter.java`.

2. **Browsing, Search & Product Details**
   - Storefront `/` loads featured products (`GET /product`), new arrivals (`GET /product/arrival`), and categories (`GET /category/list-category`).
   - Catalog `/product/category` uses `POST /product/list` (0-based paging, category/subcategory filter, search, sort) + `GET /category/list-subcategory/{parentId}`.
   - Detail `/product/[id]` merges `GET /product` + `GET /product/detail/{id}` so users can select a `ProductUnit` (Piece/Pack/Box) and quantity.

3. **Cart Management**
   - Add item: `POST /tokyo/gropup/cart` (`cart-services` calls `product-services` via Feign to validate product status & unit price, persists `CartDetail`).
   - List cart: `GET /tokyo/gropup/cart/list` (re-enriches product names/images/unit labels via Feign).
   - Update qty: `PATCH /tokyo/gropup/cart/{productId}/quantity/` (trailing slash).
   - Remove item: `DELETE /tokyo/gropup/cart/{cartDetailId}`.

4. **Checkout, Stock & Manual Payment Flow**
   - **Checkout:** Customer submits `POST /tokyo/gropup/transaction` with optional `addressId`, `deliveryMethod`, `paymentChannelCode`, and `cartItems: [{ cartDetailId, quantity, price }]`. An omitted `cartItems` checks out the whole cart. A provided list contains the cart rows, quantities, and unit prices reviewed by the customer. `PICKUP` is the default and `LOCAL_DELIVERY` and `OUTSIDE_DELIVERY` require a valid saved address.
     - `transaction-services` reads the customer's current cart via `CartClient.getCartDetail`, verifies the reviewed rows, and computes the total from their stored unit prices and quantities. When saving the order, it deletes only the purchased rows in the same PostgreSQL transaction across `cart_service` and `transaction_service`. It generates an `orderId`, records the delivery address when available, and publishes `TransactionCreatedEvent` to Kafka `tokyo.transaction.created` after commit.
     - Android uses `/cart` to select cart rows and `/checkout` to choose delivery and review the selected items, address, and total before creating an order.
   - **Stock Behavior (Current State):** **No stock reservation or deduction occurs at checkout**, and **no stock restoration occurs on cancel/expiry**. Instead, `Product.totalSold` is incremented via `ProductClient.incrementTotalSold` *after* admin approves payment.
   - **Payment Window (No External Gateway / No Webhooks):**
     - `payment-services` consumes `tokyo.transaction.created` and idempotently opens a `Payment` (`WAITING_PAYMENT`, 30-min `expiresAt`).
     - The payment window copies the delivery method and preselects the checkout channel when it is enabled. The customer can select another enabled channel via `POST /payment/{id}/method`. Bank transfer and e-wallet require one proof photo before `POST /payment/{id}/confirm` moves the payment to `WAITING_CONFIRMATION`. QRIS, COD, and Tokyo Point can be confirmed without an upload. All channels follow the manual review flow.
     - Admin reviews `/admin/payments` inbox and calls `POST /ad-min/payment/{id}/approve` (`PAID`) or `.../reject` (`REJECTED`).
     - `PaymentExpiryScheduler` (every 60s) and lazy `lapseIfOverdue()` checks expire overdue `WAITING_PAYMENT` records -> `EXPIRED`.
     - On `PAID` / `REJECTED` / `EXPIRED`, `payment-services` publishes `PaymentCompletedEvent` to Kafka `tokyo.payment.completed` (`AFTER_COMMIT`), which `transaction-services` consumes to finalize the `Transaction`.

### Order & Payment State Machines

```mermaid
stateDiagram-v2
    state "PaymentStatus (payment-services)" as PS {
        [*] --> P_WP: Kafka tokyo.transaction.created
        P_WP: WAITING_PAYMENT
        P_WC: WAITING_CONFIRMATION
        P_PAID: PAID (terminal)
        P_REJ: REJECTED (terminal)
        P_EXP: EXPIRED (terminal)

        P_WP --> P_WP: POST /payment/{id}/method
        P_WP --> P_WC: POST /payment/{id}/confirm (Customer)
        P_WP --> P_EXP: Scheduler / lapseIfOverdue (30m TTL)
        P_WC --> P_PAID: POST /ad-min/payment/{id}/approve (Admin)
        P_WC --> P_REJ: POST /ad-min/payment/{id}/reject (Admin)
    }

    state "TransactionStatus (transaction-services)" as TS {
        [*] --> T_WP: POST /transaction
        T_WP: WAITING_PAYMENT
        T_SUC: SUCCESS (terminal)
        T_FAIL: FAILED (terminal)
        T_EXP: EXPIRED (terminal)

        T_WP --> T_SUC: Kafka APPROVED (+ incrementTotalSold)
        T_WP --> T_FAIL: Kafka REJECTED
        T_WP --> T_EXP: Kafka EXPIRED
    }
```

> **Note on `TransactionStatus`:** Enum (`Backend/transaction-services/.../enums/TransactionStatus.java`) also defines `PENDING` (legacy) and `WAITING_CONFIRMATION`, but `payment-services` does **not** publish a Kafka event on customer confirm—so `Transaction.status` stays `WAITING_PAYMENT` until final settlement (`SUCCESS` / `FAILED` / `EXPIRED`).

---

## 2. Backend (BE) Architecture & Endpoints

### Service Boundaries & Data Ownership

All services share a single PostgreSQL database (`tokyo_db` locally via Docker; Supabase `postgres` in default YAML) isolated by Hibernate `default_schema`.

| Service | Port | DB Schema | Owned Tables / Entities (Exact Path Prefix) | Infra Participation |
|---|---|---|---|---|
| `discovery-server` | `8761` | — | None (`DiscoveryServerApplication.java`, `spring.application.name=tokyo-gateway`) | Eureka Server (`@EnableEurekaServer`) |
| `common` | *(lib)* | — | Shared `BaseEntity`, `BaseResponse`, `PagingRequest`, `PagingResponse`, `JwtService`, `JwtAuthenticationFilter`, `GlobalExceptionHandler`, `KafkaTopics`, `TransactionCreatedEvent`, `PaymentCompletedEvent`, `PaymentOutcome`, `ProductionStatus` (`Backend/common/src/main/java/com/tokyo/common/`) | Maven dependency of services |
| `user-services` | `5100` | `user_service` | `user_entities` (`UserEntity`), `addresses` (`Address`), `admin_account` (`AdminAccount`), `otp_verification` (`OtpVerification`), `refresh_token` (`RefreshToken`), `voucher` (`Voucher`), `user_voucher` (`UserVoucher`) — `Backend/user-services/.../entity/` | No Eureka, No Kafka |
| `product-services` | `5001` | `product_service` | `products` (`Product`), `product_groups` (`ProductGroup`, links variants), `product_units` (`ProductUnit`), `product_images` (`ProductImage`), `product_flash_sale` (`ProductFlashSale`), `categories` (`Category`), `brands` (`Brand`), `supplier` (`Supplier`, unused) — `Backend/product-services/.../entity/` | Eureka dep in POM (not enabled in YAML/main), Scheduler (`ProductStatusScheduler`) |
| `cart-services` | `5002` | `cart_service` | `carts` (`Cart`), `cart_details` (`CartDetail`) — `Backend/cart-services/.../entity/` | Eureka Client, OpenFeign |
| `transaction-services` | `5004` | `transaction_service` | `transactions` (`Transaction` + embedded `TransactionAddress`), `transaction_detail` (`TransactionDetail`) — `Backend/transaction-services/.../entity/` | Eureka Client, OpenFeign, Kafka Producer & Consumer |
| `payment-services` | `5101` | `payment_service` | `payments` (`Payment`, unique index on `transaction_id`) — `Backend/payment-services/.../entity/`. Schema ensured on startup via `resources/schema.sql`. Channels in YAML (`PaymentProperties`). | Eureka Client, Kafka Producer & Consumer, Scheduler (`PaymentExpiryScheduler`) |

---

### Controller & Endpoint Tables

All endpoints return `BaseResponse { status, code, message, data }` unless noted as raw DTO.

#### A. `user-services` (`:5100`) — `Backend/user-services/src/main/java/com/tokyo/onlineshop/userservices/controller/`
| Controller | Method | Full URL | Path / Query Params | Request DTO | Response DTO | Auth / Role |
|---|---|---|---|---|---|---|
| `RegisterController` | `POST` | `/tokyo/request-otp` | — | `RequestOtpDto { phoneNumber }` | `String` | Public |
| `RegisterController` | `POST` | `/tokyo/verify-otp` | — | `VerifyOtpRequest { code, phoneNumber }` | `String` | Public |
| `RegisterController` | `POST` | `/tokyo/register` | — | `RegisterRequest { name, phoneNumber, pin, confirmationPin }` | `String` | Public |
| `AuthController` | `POST` | `/tokyo/api-auth/login` | — | `LoginRequest { phoneNumber, pin }` | `TokenResponse { accessToken, refreshToken }` | Public |
| `AuthController` | `POST` | `/tokyo/api-auth/refresh` | — | `RefreshTokenRequest { refreshToken }` | `TokenResponse` | Public |
| `AuthController` | `POST` | `/tokyo/api-auth/delete` | — | `RefreshTokenRequest { refreshToken }` | `204 No Content` | Public |
| `AuthController` | `GET` | `/tokyo/api-auth/me` | — | — | `GetProfileResponse` | Authenticated |
| `UserController` | `GET` | `/tokyogo/user/profile` | — | — | `UserDataResponse` | Authenticated |
| `UserController` | `POST` | `/tokyogo/user/address` | — | `CreateAddressRequest` | `201 CreateAddressDto` | Authenticated |
| `UserController` | `GET` | `/tokyogo/user/address/list` | — | — | `List<GetUserAddressDto>` | Authenticated |
| `AdminController` | `POST` | `/tokyo/group/ad-min/login` | — | `AdminLoginRequest { email, password }` | `Map { accessToken }` | Public |
| `AdminController` | `POST` | `/tokyo/group/ad-min/voucher` | — | `CreateVoucherRequest` | `BaseResponse<VoucherDto>` | `ROLE_ADMIN` |
| `AdminController` | `PUT` | `/tokyo/group/ad-min/voucher/{voucherId}` | Path: `voucherId` | `UpdateVoucherRequest` | `BaseResponse<VoucherDto>` | `ROLE_ADMIN` |
| `AdminController` | `POST` | `/tokyo/group/ad-min/voucher/list` | — | `VoucherListFilter` (0-based `PagingRequest`) | `BaseResponse<PagingResponse<VoucherListResponse>>` | `ROLE_ADMIN` |

#### B. `product-services` (`:5001`) — `Backend/product-services/src/main/java/com/tokyo/onlineshop/productservices/controller/`
| Controller | Method | Full URL | Path / Query Params | Request DTO | Response DTO | Auth / Role |
|---|---|---|---|---|---|---|
| `AdminController` | `POST` | `/tokyo/gropup/ad-min/category` | — | `CreateCategoryRequest { name, parent_id }` | `201 BaseResponse<CreateCategoryResponse>` | `ROLE_ADMIN` |
| `AdminController` | `PUT` | `/tokyo/gropup/ad-min/category/{id}` | Path: `id` (category UUID) | `RenameCatalogRequest { name }` | `200 BaseResponse<CreateCategoryResponse>` | `ROLE_ADMIN` |
| `AdminController` | `POST` | `/tokyo/gropup/ad-min/category/add-image/{id}` | Path: `id` | Multipart: `images` | `201 BaseResponse<CreateCategoryImageResponse>` | `ROLE_ADMIN` |
| `AdminController` | `POST` | `/tokyo/gropup/ad-min/brand` | — | `CreateBrandRequest { name }` | `201 BaseResponse<CreateBrandResponse>` | `ROLE_ADMIN` |
| `AdminController` | `PUT` | `/tokyo/gropup/ad-min/brand/{id}` | Path: `id` (brand UUID) | `RenameCatalogRequest { name }` | `200 BaseResponse<CreateBrandResponse>` | `ROLE_ADMIN` |
| `AdminController` | `POST` | `/tokyo/gropup/ad-min/product` | — | Multipart: `metadata` (`CreateProductRequest`), `images` | `201 BaseResponse<CreateProductResponse>` | `ROLE_ADMIN` |
| `AdminController` | `PUT` | `/tokyo/gropup/ad-min/product/{id}` | Path: `id` | Multipart: `metadata` (`CreateProductRequest`), `images` | `BaseResponse<CreateProductResponse>` | `ROLE_ADMIN` |
| `AdminController` | `POST` | `/tokyo/gropup/ad-min/product/{id}/mark-new` | Path: `id` | — | `BaseResponse<Map>` | `ROLE_ADMIN` |
| `AdminController` | `POST` | `/tokyo/gropup/ad-min/flash-sale/{product_id}` | Path: `product_id` | `FlashSaleRequest { requests }` | `201 BaseResponse<FlashSaleResponse>` | `ROLE_ADMIN` |
| `AdminController` | `POST` | `/tokyo/gropup/ad-min/flash-sale/{flash_sale_id}/end` | Path: `flash_sale_id` | — | `200 BaseResponse<{ flashSaleId, status }>` (`ENDED`, or `CANCELLED` if not started) | `ROLE_ADMIN` |
| `BrandController` | `GET` | `/tokyo/gropup/brand/list-brand` | — | — | `BaseResponse<List<CreateBrandResponse>>` | Public |
| `CategoryController` | `GET` | `/tokyo/gropup/category/list-category` | — | — | `BaseResponse<List<CategoryListResponse>>` | Public |
| `CategoryController` | `GET` | `/tokyo/gropup/category/list-subcategory/{parentId}` | Path: `parentId` | — | `BaseResponse<List<GetSubCategoryListResponse>>` | Public |
| `ProductController` | `GET` | `/tokyo/gropup/product` | — | — | `BaseResponse<List<ProductCard>>` | Public |
| `ProductController` | `GET` | `/tokyo/gropup/product/arrival` | — | — | `BaseResponse<List<ProductCard>>` | Public |
| `ProductController` | `GET` | `/tokyo/gropup/product/hot` | — | — | `BaseResponse<List<ProductCard>>` | Public |
| `ProductController` | `GET` | `/tokyo/gropup/product/new` | — | — | `BaseResponse<List<ProductCard>>` | Public |
| `ProductController` | `GET` | `/tokyo/gropup/product/flash-sale` | — | — | `BaseResponse<List<ProductOnFlashSaleResponse>>` (running now, one entry per unit) | Public |
| `ProductController` | `GET` | `/tokyo/gropup/product/detail/{id}` | Path: `id` | — | `BaseResponse<GetProductDetailResponse>` | Public |
| `ProductController` | `GET` | `/tokyo/gropup/product/{slug}/variants` | Path: `slug` (group slug, `groupSlug` in detail) | — | `BaseResponse<List<ProductVariantCard>>` | Public |
| `ProductController` | `GET` | `/tokyo/gropup/product/category-list/{categoryId}` | Path: `categoryId`; Query: `current-pages` (`0`), `size` (`10`) | — | `BaseResponse<PagingResponse<ProductCard>>` | Public |
| `ProductController` | `POST` | `/tokyo/gropup/product/list` | — | `RequestProductListDto` (0-based) | `BaseResponse<PagingResponse<ProductCard>>` | Public |
| `ProductController` | `GET` | `/tokyo/gropup/product/{id}` *(internal)* | Path: `id` | — | `GetProductClientResponse` (raw) | Public *(unsecured!)* |
| `ProductController` | `POST` | `/tokyo/gropup/product/unit/{productId}` *(internal)* | Path: `productId` | `List<UUID>` unitIds | `List<GetProductUnitResponse>` (raw) | Public *(unsecured!)* |
| `ProductController` | `POST` | `/tokyo/gropup/product/list-by-ids` *(internal)* | — | `List<UUID>` productIds | `List<GetProductClientResponse>` (raw) | Public *(unsecured!)* |
| `ProductController` | `POST` | `/tokyo/gropup/product/increment-sold` *(internal)* | — | `List<IncrementSoldRequest>` | `BaseResponse<Integer>` | Public *(unsecured!)* |

#### C. `cart-services` (`:5002`) — `Backend/cart-services/src/main/java/com/tokyoonlineshop/cartservices/controller/CartController.java`
| Method | Full URL | Path / Query Params | Request DTO | Response DTO | Auth / Role |
|---|---|---|---|---|---|
| `POST` | `/tokyo/gropup/cart` | — | `AddProductRequest { productId, quantity, unit: List<UUID> }` | `201 BaseResponse<List<AddProductResponse>>` | Authenticated |
| `GET` | `/tokyo/gropup/cart/list` | — | — | `BaseResponse<CartListResponse { itemList, grandTotal }>` | Public / Optional Auth |
| `PATCH` | `/tokyo/gropup/cart/{productId}/quantity/` *(trailing `/`)* | Path: `productId`; optional query `cartDetailId` (needed when one product is in the cart in several units) | Raw `int` quantity | `BaseResponse<null>` | Authenticated |
| `DELETE` | `/tokyo/gropup/cart/{cartDetailId}` | Path: `cartDetailId` | — | `204 BaseResponse<null>` | Authenticated |
| `GET` | `/tokyo/gropup/cart/cartDetail` *(internal)* | — | — | `List<CartDetailDto>` (raw) | Authenticated |
| `DELETE` | `/tokyo/gropup/cart` *(internal)* | — | — | `BaseResponse<null>` | Authenticated |

#### D. `transaction-services` (`:5004`) — `Backend/transaction-services/src/main/java/com/tokyo/onlineshop/transactionservices/controller/`
| Controller | Method | Full URL | Path / Query Params | Request DTO | Response DTO | Auth / Role |
|---|---|---|---|---|---|---|
| `TransactionController` | `POST` | `/tokyo/gropup/transaction` | — | `AddTransactionRequest? { addressId?, deliveryMethod?, paymentChannelCode?, cartItems?: [{ cartDetailId, quantity, price }] }` | `201 BaseResponse<AddTransactionResponseDto>` | Authenticated |
| `TransactionController` | `GET` | `/tokyo/gropup/transaction/delivery-methods` | — | — | `BaseResponse<List<DeliveryMethodDto>>` | Authenticated |
| `TransactionController` | `GET` | `/tokyo/gropup/transaction/list` | Query: `currentPage` (`1`), `pageSize` (`10`), `startDate?`, `endDate?` | — | `BaseResponse<PagingResponse<GetTransactionListDto>>` | Authenticated (own) |
| `TransactionController` | `GET` | `/tokyo/gropup/transaction/{transactionId}` | Path: `transactionId` | — | `BaseResponse<GetTransactionDetailResponseDto>` | Authenticated + Owner |
| `AdminTransactionController` | `GET` | `/tokyo/gropup/ad-min/transaction/list` | Query: `currentPage` (`1`), `pageSize` (`10`), `startDate?`, `endDate?`, `status?`, `keyword?` | — | `BaseResponse<PagingResponse<GetAdminTransactionListDto>>` | `ROLE_ADMIN` |
| `AdminTransactionController` | `GET` | `/tokyo/gropup/ad-min/transaction/{transactionId}` | Path: `transactionId` | — | `BaseResponse<GetTransactionDetailResponseDto>` | `ROLE_ADMIN` |

#### E. `payment-services` (`:5101`) — `Backend/payment-services/src/main/java/com/tokyo/onlineshop/paymentservices/controller/`
| Controller | Method | Full URL | Path / Query Params | Request DTO | Response DTO | Auth / Role |
|---|---|---|---|---|---|---|
| `PaymentController` | `GET` | `/tokyo/gropup/payment/channels` | — | — | `BaseResponse<List<PaymentChannelDto>>` | Authenticated |
| `PaymentController` | `GET` | `/tokyo/gropup/payment/transaction/{transactionId}` | Path: `transactionId` | — | `BaseResponse<PaymentResponseDto>` | Owner or `ROLE_ADMIN` |
| `PaymentController` | `POST` | `/tokyo/gropup/payment/{paymentId}/method` | Path: `paymentId` | `SelectPaymentMethodRequest { channelCode }` | `BaseResponse<PaymentResponseDto>` | Owner or `ROLE_ADMIN` |
| `PaymentController` | `POST` | `/tokyo/gropup/payment/{paymentId}/proof` | Path: `paymentId` | Multipart: one `file` or `proof` part | `BaseResponse<PaymentResponseDto>` | Owner |
| `PaymentController` | `GET` | `/tokyo/gropup/payment/{paymentId}/proof` | Path: `paymentId` | — | Image with its content type | Owner or `ROLE_ADMIN` |
| `AdminPaymentController` | `GET` | `/tokyo/gropup/ad-min/payment/{paymentId}/proof` | Path: `paymentId` | — | Image with its content type | `ROLE_ADMIN` |
| `PaymentController` | `POST` | `/tokyo/gropup/payment/{paymentId}/confirm` | Path: `paymentId` | `ConfirmPaymentRequest? { payerName?, note? }` | `BaseResponse<PaymentResponseDto>` | Owner or `ROLE_ADMIN` |
| `AdminPaymentController` | `GET` | `/tokyo/gropup/ad-min/payment/inbox` | Query: `currentPage` (`1`), `pageSize` (`10`), `status` (`WAITING_CONFIRMATION`\|`ALL`\|...), `keyword?` | — | `BaseResponse<PagingResponse<AdminPaymentListDto>>` | `ROLE_ADMIN` |
| `AdminPaymentController` | `GET` | `/tokyo/gropup/ad-min/payment/inbox/count` | — | — | `BaseResponse<PaymentInboxCountDto>` | `ROLE_ADMIN` |
| `AdminPaymentController` | `GET` | `/tokyo/gropup/ad-min/payment/{paymentId}` | Path: `paymentId` | — | `BaseResponse<AdminPaymentListDto>` | `ROLE_ADMIN` |
| `AdminPaymentController` | `GET` | `/tokyo/gropup/ad-min/payment/transaction/{transactionId}` | Path: `transactionId` | — | `BaseResponse<AdminPaymentListDto>` | `ROLE_ADMIN` |
| `AdminPaymentController` | `POST` | `/tokyo/gropup/ad-min/payment/{paymentId}/approve` | Path: `paymentId` | — | `BaseResponse<AdminPaymentListDto>` | `ROLE_ADMIN` |
| `AdminPaymentController` | `POST` | `/tokyo/gropup/ad-min/payment/{paymentId}/reject` | Path: `paymentId` | `RejectPaymentRequest? { reason? }` | `BaseResponse<AdminPaymentListDto>` | `ROLE_ADMIN` |

---

### Inter-Service Communication: Feign Clients & Kafka Events

#### Feign Clients (All use explicit `${services.*.url}` — bypassing Eureka load balancing)
| Caller | Client Class & Path | Target | Calls | Purpose | Error / Fallback Behavior |
|---|---|---|---|---|---|
| `cart-services` | `ProductClient` (`Backend/cart-services/.../client/ProductClient.java`) | `product-services` (`:5001/tokyo/gropup/product`) | `GET /{id}`, `POST /list-by-ids`, `POST /unit/{productId}` | Validate product/units & enrich cart list | No fallback. `addProduct` catches `FeignException` -> `400`; `getCartList`/`getCartDetail` propagate raw error. |
| `transaction-services` | `CartClient` (`Backend/transaction-services/.../client/CartClient.java`) | `cart-services` (`:5002/tokyo/gropup/cart`) | `GET /cartDetail`, `DELETE /` (forwards `Authorization`) | Snapshot cart into `TransactionDetail`; clear cart | No fallback. `getCartDetail` wrapped -> `400`; `deleteUserCart` propagates & rolls back `@Transactional`. |
| `transaction-services` | `UserClient` (`Backend/transaction-services/.../client/UserClient.java`) | `user-services` (`:5100/tokyogo/user`) | `GET /address/list` (forwards `Authorization`) | Snapshot delivery address into `TransactionAddress` | No fallback; propagates & rolls back checkout. |
| `transaction-services` | `ProductClient` (`Backend/transaction-services/.../client/ProductClient.java`) | `product-services` (`:5001/tokyo/gropup/product`) | `POST /increment-sold` (no Auth header) | Increment `totalSold` on `APPROVED` payment | No fallback. Swallowed in `incrementSoldQuietly` (logs error, order still marks `SUCCESS`). |

#### Kafka Event Bus (`Backend/common/.../event/KafkaTopics.java`)
| Topic | Producer | Consumer | Payload | Trigger / Idempotency |
|---|---|---|---|---|
| `tokyo.transaction.created` | `transaction-services` (`TransactionEventPublisher`, `@TransactionalEventListener(AFTER_COMMIT)`) | `payment-services` (`TransactionCreatedListener`) | `TransactionCreatedEvent { transactionId, orderId, userId, grandTotal, createdAt, deliveryMethod?, paymentChannelCode? }` | Triggered on checkout commit. Idempotent via `existsByTransactionId` + unique DB index. |
| `tokyo.payment.completed` | `payment-services` (`PaymentEventPublisher`, `@TransactionalEventListener(AFTER_COMMIT)`) | `transaction-services` (`PaymentCompletedListener`) | `PaymentCompletedEvent { paymentId, transactionId, orderId, userId, outcome, reason, reviewedBy, occurredAt }` | Triggered on Admin approve/reject or expiry. Idempotent: ignores if `Transaction` already in terminal state. |

### Checkout Delivery Methods and Payment Channels

The shared `DeliveryMethod` enum defines `PICKUP` (Ambil di Toko), `LOCAL_DELIVERY` (Antar Sekitar Guntung), and `OUTSIDE_DELIVERY` (Antar Luar Guntung). The delivery-methods endpoint returns each option's `code`, `label`, `description`, and `requiresAddress`.

- `BANK_TRANSFER` requires proof and offers `BNI` and `SEABANK`.
- `QRIS` offers `QRIS_MAIN`, with its QR image at `/images/payment/qris.png`.
- `E_WALLET` requires proof and offers `DANA` and `OVO`.
- `COD` and `TOKYO_POINT` each offer a channel with the same code.

Each payment can have one proof photo. The owner can upload or replace it while the payment is `WAITING_PAYMENT`. The file must be non-empty, at most 2 MiB (2,097,152 bytes), and have matching JPEG, PNG, or WebP content type and signature. The multipart request limit is 2560 KiB. Spring returns HTTP 413 for uploads that exceed its multipart limits. Proof reads return HTTP 404 when the photo is missing. Responses expose authenticated proof URLs and upload timestamps. The `payment_proofs` Compose volume persists files at `/app/uploads/payment-proofs`.

For existing PostgreSQL installations created with the original two-method enum, apply [the payment method constraint migration](../infra/expand-payment-methods.sql) before enabling the new channels. Fresh databases get the expanded constraint from Hibernate.

### Backend Checkout & Settlement Sequence Diagram

```mermaid
sequenceDiagram
    actor Customer
    participant Tx as transaction-services (:5004)
    participant Cart as cart-services (:5002)
    participant User as user-services (:5100)
    participant Kafka as Kafka (:9092)
    participant Pay as payment-services (:5101)
    participant Prod as product-services (:5001)
    actor Admin

    Customer->>Tx: POST /tokyo/gropup/transaction { addressId?, deliveryMethod?, paymentChannelCode? }
    Tx->>Cart: Feign GET /cartDetail (Bearer JWT)
    Cart-->>Tx: List<CartDetailDto>
    Tx->>User: Feign GET /address/list (Bearer JWT)
    User-->>Tx: List<Address>
    Tx->>Cart: Feign DELETE / (Bearer JWT)
    Tx->>Tx: Commit Transaction (WAITING_PAYMENT)
    Tx-->>Customer: 201 Created { transactionId, orderId }
    Tx-)Kafka: AFTER_COMMIT: tokyo.transaction.created
    Kafka-)Pay: Consume TransactionCreatedEvent
    Pay->>Pay: Insert Payment (WAITING_PAYMENT, +30m TTL)

    Customer->>Pay: POST /payment/{id}/method { channelCode }
    opt Bank transfer or e-wallet
        Customer->>Pay: POST /payment/{id}/proof (one photo)
    end
    Customer->>Pay: POST /payment/{id}/confirm { payerName, note }
    Pay->>Pay: Payment -> WAITING_CONFIRMATION

    Admin->>Pay: POST /ad-min/payment/{id}/approve
    Pay->>Pay: Commit Payment -> PAID
    Pay-)Kafka: AFTER_COMMIT: tokyo.payment.completed (APPROVED)
    Kafka-)Tx: Consume PaymentCompletedEvent
    Tx->>Prod: Feign POST /increment-sold (non-fatal)
    Tx->>Tx: Transaction -> SUCCESS
```

---

## 3. Frontend (FE) Structure & Flows

Root: `Frontend/tokyogo-frontend` (Next.js App Router, React 19, Tailwind CSS v4, `sonner`, `recharts`, `@react-google-maps/api`).

### Folder Structure
```text
Frontend/tokyogo-frontend/
├── app/
│   ├── layout.tsx, globals.css, page.tsx          # Root layout (Toaster, Material Symbols) & Home
│   ├── login/, register/, profile/       # Customer auth & profile
│   ├── product/category/ (components/, hooks/, lib/) & product/[id]/
│   ├── cart/, payment/[transactionId]/, orders/ (components/, [id]/)
│   ├── components/                                # LoginPromptModal, AddAddressModal
│   └── admin/
│       ├── layout.tsx, components/ (AdminThemeProvider, AdminSidebar, AdminTopbar, ui, charts), lib/format.ts
│       ├── (auth)/login/page.tsx
│       └── (panel)/layout.tsx, page.tsx, products/, transactions/, payments/, vouchers/, customers/, sales/, site/
├── hooks/useAuth.ts                               # sessionStorage["user"] + logout()
├── services/                                      # config.ts, authFetch.ts, adminAuth.ts, *Service.ts, adminMocks.ts
└── types/api.ts                                   # Shared TypeScript DTOs
```

### Route Map

#### Storefront Routes
| Route | File (`Frontend/tokyogo-frontend/...`) | Auth | Purpose & Key Components |
|---|---|---|---|
| `/` | `app/page.tsx` | Public | Home: hero, categories, product grid, new arrivals, quick `AddToCartModal`, `LoginPromptModal`. |
| `/product/category` | `app/product/category/page.tsx` | Public | Filtered/searched/sorted catalog (`useCategoryPage`, `Sidebar`, `SubcategoryBar`, `ProductGrid`, `ProductCard`). |
| `/product/[id]` | `app/product/[id]/page.tsx` | Public | Product detail, Piece/Pack/Box unit selector, add-to-cart (`LoginPromptModal`). |
| `/login` | `app/login/page.tsx` | Public | Customer phone+PIN login (`?registered=true` success modal). |
| `/register` | `app/register/page.tsx` | Public | Name, phone, PIN, confirmation PIN -> `registerUser` -> `/login?registered=true`. |
| `/profile` | `app/profile/page.tsx` | Customer | Profile, membership badge, saved addresses + `AddAddressModal` (Google Maps picker). |
| `/cart` | `app/cart/page.tsx` | Customer | Cart CRUD, **Metode Pengiriman** selector (`PICKUP`, `LOCAL_DELIVERY`, `OUTSIDE_DELIVERY`), conditional pickup info / `AddressDropdown`, `CheckoutReviewModal`, `CheckoutConfirmationModal`. |
| `/payment/[transactionId]` | `app/payment/[transactionId]/page.tsx` | Customer | Countdown timer, 5-method channel picker (`BANK_TRANSFER`, `QRIS`, `E_WALLET`, `COD`, `TOKYO_POINT`), copyable transfer details, **Upload Payment Screenshot** form (max 2 MB JPG/PNG/WebP), "I Have Paid" modal, 8s polling while `WAITING_CONFIRMATION`. |
| `/orders` | `app/orders/page.tsx` | Customer | Paginated orders grouped by status priority (`TransactionCard`, `StatusBadge`). |
| `/orders/[id]` | `app/orders/[id]/page.tsx` | Customer | Order detail + CTA to `/payment/[transactionId]` if unpaid. |

#### Admin Routes (Guarded by `app/admin/(panel)/layout.tsx` -> `isAdminLoggedIn()`)
| Route | File (`Frontend/tokyogo-frontend/...`) | Data Source | Purpose |
|---|---|---|---|
| `/admin/login` | `app/admin/(auth)/login/page.tsx` | Live | Admin email+password login. |
| `/admin` | `app/admin/(panel)/page.tsx` | Hybrid | Live product/category counts & hot products + **mock** revenue/profit charts (`adminMocks.ts`). |
| `/admin/products` | `app/admin/(panel)/products/page.tsx` | Live | Product table, mark-as-new; delete is disabled/unimplemented. |
| `/admin/products/new` & `[id]/edit` | `app/admin/(panel)/products/...` | Live | Create/edit product (`ProductForm.tsx`, multipart). |
| `/admin/products/[id]/flash-sale` | `app/admin/(panel)/products/[id]/flash-sale/page.tsx` | Live *(broken URL)* | Per-unit flash sale config (see FE/BE mismatch in §4). |
| `/admin/products/categories` | `app/admin/(panel)/products/categories/page.tsx` | Live | Manage categories, subcategories, category images, brands. |
| `/admin/transactions` & `[id]` | `app/admin/(panel)/transactions/...` | Live | Filterable order list (`All` / `Needs review`) + structured receipt detail view (total, timestamps, customer, method, delivery/pickup, protected payment proof photo viewer, items) + always-visible Decision card (Accept/Reject enabled on `WAITING_CONFIRMATION`, disabled otherwise), redirecting to `/admin/payments`. |
| `/admin/payments` | `app/admin/(panel)/payments/page.tsx` | Live | 20s-polled payment review inbox + Approve/Reject modals + detail link to `/admin/transactions/[id]` (`AdminSidebar` also polls count every 20s). |
| `/admin/vouchers` | `app/admin/(panel)/vouchers/page.tsx` | Live | Voucher CRUD + filters (`VoucherFormModal.tsx`). |
| `/admin/customers`, `/admin/sales`, `/admin/site` | `app/admin/(panel)/...` | **Mock** | UI prototypes backed by `services/adminMocks.ts` (`MockBadge`), except live `getHotProducts()` on `/admin/sales`. |

### State Management & API Integration (`Frontend/tokyogo-frontend/services/`)

No Redux/Zustand store: state is local React state + URL query params + `AdminThemeContext` (`localStorage["tokyogo-admin-theme"]`) + `hooks/useAuth.ts`.

| Service File | Base URL (`services/config.ts`) | Auth Wrapper | Key Functions -> BE Endpoints | Primary FE Callers |
|---|---|---|---|---|
| `authFetch.ts` | `AUTH_API_BASE_URL` (`:5100`) | Customer JWT + auto-refresh (preserves multipart boundary for `FormData`) | `POST /tokyo/api-auth/refresh`, `POST /tokyo/api-auth/delete` | All customer service files, `hooks/useAuth.ts` |
| `authService.ts` | `:5100` | Public / `authFetch` | `registerUser`, `loginUser`, `getCurrentUser`, `getUserProfile`, `getUserAddressList`, `addAddress` | `/register`, `/login`, `/profile`, `/cart`, `AddAddressModal` |
| `productService.ts` | `API_BASE_URL` (`:5001`) | Public | `getProducts`, `getArrivalProducts`, `getProductList` (`POST /product/list`), `getProductDetail` | `/`, `/product/category`, `/product/[id]`, `/admin/products` |
| `categoryService.ts` | `:5001` | Public | `getCategories`, `getSubCategoriesByCategoryId` | `/`, `useCategoryPage.ts` |
| `cartservice.ts` | `CART_API_BASE_URL` (`:5002`) | `authFetch` | `addToCart`, `getCartList`, `getCartCount`, `updateCartItem`, `removeFromCart` | `/`, `/product/[id]`, `/cart` |
| `transactionService.ts` | `TRANSACTION_API_BASE_URL` (`:5004`) | `authFetch` | `getDeliveryMethods`, `checkoutTransaction` (passes `deliveryMethod` + optional `addressId`), `getTransactionList`, `getTransactionDetail` | `/cart`, `/orders`, `/orders/[id]` |
| `paymentService.ts` | `PAYMENT_API_BASE_URL` (`:5101`) | `authFetch` | `getPaymentByTransaction`, `selectPaymentMethod`, `uploadPaymentProof`, `getCustomerPaymentProof`, `confirmPayment` | `/payment/[transactionId]` |
| `adminAuth.ts` | `:5100` | Admin JWT (no refresh) | `adminLogin` (`POST /tokyo/group/ad-min/login`), `adminFetch` | `/admin/login`, all `admin*Service.ts` |
| `adminProductService.ts` | `:5001` | `adminFetch` / Public | `createProduct`, `updateProduct`, `markProductAsNew`, `createFlashSale`*, `endFlashSale`*, `createCategory`, `uploadCategoryImage`, `createBrand`, `getBrandList`, `getHotProducts` | `/admin`, `/admin/products/**`, `/admin/sales` |
| `adminTransactionService.ts` | `:5004` | `adminFetch` | `getAdminTransactionList`, `getAdminTransactionDetail` | `/admin/transactions`, `/admin/transactions/[id]` |
| `adminPaymentService.ts` | `:5101` | `adminFetch` | `getAdminPaymentInbox`, `getAdminPaymentInboxCount`, `getAdminPaymentByTransaction`, `getAdminPaymentProof`, `approvePayment`, `rejectPayment` | `AdminSidebar`, `/admin/payments`, `/admin/transactions/[id]` |
| `adminVoucherService.ts` | `:5100` | `adminFetch` | `createVoucher`, `updateVoucher`, `listVouchers` | `/admin/vouchers`, `VoucherFormModal` |

### Frontend Navigation Flow Diagram

```mermaid
flowchart LR
    Home["/ Home"] --> Cat["/product/category"]
    Home --> Detail["/product/[id]"]
    Cat --> Detail
    Detail -->|Unauth| Login["/login or /register"]
    Detail -->|Add to Cart| Cart["/cart (Metode Pengiriman + Address)"]
    Home -->|Quick Add| Cart
    Cart -->|Checkout Modal| Pay["/payment/[transactionId]"]
    Pay -->|Select Channel, Upload Proof if needed & Confirm| Poll["WAITING_CONFIRMATION (8s poll)"]
    Poll -->|Admin Reviews on /admin/payments or /admin/transactions/[id]| Paid["PAID -> /orders/[id]"]
    Poll -->|Rejected / Expired| End["REJECTED / EXPIRED"]
    Orders["/orders"] -->|WAITING_PAYMENT| Pay
    Orders -->|Other Statuses| OrderDetail["/orders/[id]"]
```

---

## 4. Critical Production Invariants & Rules (Do Not Break)

### Must-Respect Codebase Conventions
1. **URL Prefix Split (Intentional Typo):** `product-services`, `cart-services`, `transaction-services`, and `payment-services` all use `/tokyo/gropup/...`. `user-services` uses `/tokyo/...`, `/tokyogo/user/...`, and `/tokyo/group/ad-min/...` (no typo). **Never "fix" `gropup` -> `group` on only one side.**
2. **Pagination Indexing Split:** `POST /product/list` and `POST /ad-min/voucher/list` are **0-based** (`currentPage=0`). `GET /transaction/list`, `GET /ad-min/transaction/list`, and `GET /ad-min/payment/inbox` are **1-based** (`currentPage=1`).
3. **Auth Isolation:** Customer (`localStorage.token` + `refreshToken`, `sub = UUID`) and Admin (`localStorage.adminToken`, `sub = email`) are strictly separate. Never send an Admin JWT to customer-only endpoints (`cart-services`, `transaction-services` customer routes) because `UUID.fromString(auth.getName())` will throw.
4. **Kafka Publishing After Commit:** Always publish Kafka events via `@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)` (as in `TransactionEventPublisher` and `PaymentEventPublisher`) so rolled-back DB transactions never emit phantom events.
5. **Payment Idempotency:** `payment_service.payments.transaction_id` has a `UNIQUE` index (`idx_payments_transaction_id`). Keep `openPaymentWindow` and `applyPaymentOutcome` idempotent against redelivered Kafka messages.
6. **Next.js 16 `<Suspense>` Rule:** Any Client Component using `useSearchParams()` must be wrapped in `<Suspense>` (documented in `Frontend/tokyogo-frontend/AGENTS.md`).

### Production-Readiness Gaps & Known Bugs (Fix Before Prod — Do Not Propagate)
- **Pricing & Cart Integrity:**
  - `TransactionDetailServiceImp` trusts `price`/`subTotal` from `CartClient.getCartDetail` without recomputing from `product-services`, and `CartDetail` prices are frozen at add-to-cart time. **Production rule:** Always re-verify authoritative prices on BE during checkout.
  - `CartServiceImp.updateCartQuantity` never recalculates `subTotal` and matches by `productId` instead of `cartDetailId`/`productUnitId`.
  - `CartServiceImp.addProduct` merges multi-unit additions into the first unit (`request.getUnit().contains(...)` bug) and lacks `@Transactional` and `quantity > 0` check.
- **Inventory & Concurrency:**
  - `Product.stock` is **never checked or decremented**; `increment-sold` has an unlocked read-modify-write race condition.
  - `Transaction` lacks optimistic locking. Payment customer updates and expiry checks use pessimistic row locks. Concurrent admin reviews can still race.
  - `TransactionRepository.findLastDailyTransaction()` has no date filter and no lock/sequence -> concurrent checkouts can collide on `orderId` (no `UNIQUE` constraint).
- **Security & Secrets:**
  - Plaintext Supabase DB credentials and `app.jwt.secret` are committed in service `application.yml`/`application.yaml` files; always override via env vars in deployment and rotate before prod.
  - `product-services` leaves internal endpoints (`POST /tokyo/gropup/product/increment-sold`, etc.) **completely public** (`anyRequest().permitAll()`).
  - `UserController.createAddress` omits `@Valid`.
- **FE/BE Contract Mismatches & Bugs:**
  - **Flash Sale URL Mismatch:** FE `adminProductService.ts` calls `POST /ad-min/product/{id}/flash-sale` and `POST /ad-min/product/{id}/end-flash-sale`, while BE `product-services` `AdminController` exposes `POST /ad-min/flash-sale/{product_id}` and `POST /ad-min/flash-sale/{flash_sale_id}/end`. The request fields differ too.
  - **Flash Sale Pricing:** `product-services` `POST /product/unit/{productId}` returns the price to pay now plus `isFlashSale`, `originalPrice`, `flashSaleEndDate`. `CartPriceService` refreshes saved cart prices when the cart is listed or checked out. Product list/detail still return only the normal price. Flash sale dates are stored as WIB. `product_flash_sale` holds one row per unit, reused after the sale is over.
  - **Product Update Destroys Unit UUIDs:** `PUT /ad-min/product/{id}` deletes and recreates `ProductUnit` rows with new UUIDs, breaking existing cart items and flash sales.
  - **Date Filter NPE:** `TransactionServiceImp.getTransactionList` throws NPE if only one of `startDate` or `endDate` is supplied.
  - **No Outbox Pattern:** If Kafka is unavailable after DB commit, `TransactionCreatedEvent` / `PaymentCompletedEvent` is only logged and lost.

---

## 5. Local Setup & Verification Entrypoints

### 1. Backend Stack (Docker Compose — Recommended)
Requires `infra/.env` (copy from `infra/.env.example`: `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `APP_JWT_SECRET`).
```bash
# Start Postgres (:5433), Kafka (:9092), Eureka (:8761), and all 5 microservices
docker compose -f infra/docker-compose.yml up -d --build --wait --wait-timeout 300

# View logs / rebuild single service / tear down
docker compose -f infra/docker-compose.yml logs -f payment-services
docker compose -f infra/docker-compose.yml up -d --build transaction-services
docker compose -f infra/docker-compose.yml down
```
- **Eureka Dashboard:** `http://localhost:8761`
- **Swagger UIs:** `http://localhost:<port>/swagger-ui.html` (`5100`, `5001`, `5002`, `5004`, `5101`)
- **Postman Collection:** `Tokyo-go.postman_collection.json`

### 2. Single Backend Service & Tests (Maven)
```bash
# Run a single service (from Backend/)
cd Backend
./mvnw -pl payment-services spring-boot:run

# Run module unit/context tests (note: most modules have @SpringBootTest requiring DB/Kafka)
./mvnw -pl payment-services test
./mvnw -pl transaction-services test
```

### 3. Frontend (Next.js)
```bash
cd Frontend/tokyogo-frontend
npm install
npm run dev      # http://localhost:3000
npm run lint     # ESLint
npm run build    # Production typecheck & build verification
```
Optional env for Google Maps address picker: `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in `Frontend/tokyogo-frontend/.env.local`.

### 4. Runtime E2E Verification CLI (Recommended for Agents)
Use `scripts/verify_store.py` (documented in [AGENTS.md](../AGENTS.md)) instead of raw `curl`. Requires `user-services` started with `--spring.profiles.active=local` (for `LocalTestAccountSeeder`) and `.env.local`:
```bash
python scripts/verify_store.py health
python scripts/verify_store.py --as customer flow-customer --qty 1
python scripts/verify_store.py --as customer flow-customer --qty 2 --delivery-method PICKUP --channel DANA --proof-file <IMAGE_PATH>
python scripts/verify_store.py --as admin flow-admin
python scripts/verify_store.py --as customer check-rbac
```

See [Admin catalog commands](../AGENTS.md#admin-catalog-commands) for CLI writes and the product metadata format.
