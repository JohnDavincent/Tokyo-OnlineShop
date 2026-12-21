#!/usr/bin/env python3
"""
Local-only runtime verification and admin catalog CLI for Tokyo GO.
Optimized for AI coding agents: compact JSON output, clean error handling, exit 0/1.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
import uuid
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

import requests

ALLOWED_HOSTS = {"localhost", "127.0.0.1"}
TIMEOUT_SEC = 10

DEFAULT_PORTS = {
    "discovery": 8761,
    "user": 5100,
    "product": 5001,
    "cart": 5002,
    "transaction": 5004,
    "payment": 5101,
}


def load_env_local() -> None:
    """Load key=value pairs from repo-root .env.local without overriding process env."""
    env_path = Path(__file__).resolve().parent.parent / ".env.local"
    if not env_path.is_file():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


def assert_local_url(url: str) -> str:
    """Hard-lock all target URLs to localhost / 127.0.0.1."""
    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"} or parsed.hostname not in ALLOWED_HOSTS:
        raise ValueError(f"Blocked non-local target URL: {url!r}")
    return url.rstrip("/")


def base_urls() -> dict[str, str]:
    raw = {
        "discovery": os.getenv("VERIFY_DISCOVERY_URL", f"http://localhost:{DEFAULT_PORTS['discovery']}"),
        "user": os.getenv("VERIFY_USER_URL", f"http://localhost:{DEFAULT_PORTS['user']}"),
        "product": os.getenv("VERIFY_PRODUCT_URL", f"http://localhost:{DEFAULT_PORTS['product']}"),
        "cart": os.getenv("VERIFY_CART_URL", f"http://localhost:{DEFAULT_PORTS['cart']}"),
        "transaction": os.getenv("VERIFY_TRANSACTION_URL", f"http://localhost:{DEFAULT_PORTS['transaction']}"),
        "payment": os.getenv("VERIFY_PAYMENT_URL", f"http://localhost:{DEFAULT_PORTS['payment']}"),
    }
    return {k: assert_local_url(v) for k, v in raw.items()}


def request_json(
    method: str,
    url: str,
    *,
    headers: dict[str, str] | None = None,
    json_body: Any = None,
    files: Any = None,
    params: dict[str, Any] | None = None,
) -> tuple[int, Any]:
    assert_local_url(url)
    resp = requests.request(
        method=method,
        url=url,
        headers=headers,
        json=json_body,
        files=files,
        params=params,
        timeout=TIMEOUT_SEC,
    )
    try:
        payload = resp.json() if resp.text else None
    except ValueError:
        payload = {"raw": resp.text[:300]}
    return resp.status_code, payload


def login_customer(urls: dict[str, str]) -> str:
    phone = os.getenv("AGENT_CUSTOMER_PHONE", "089999000001")
    pin = os.getenv("AGENT_CUSTOMER_PIN") or os.getenv("AGENT_CUSTOMER_PASSWORD") or "123456"
    status, data = request_json(
        "POST",
        f"{urls['user']}/tokyo/api-auth/login",
        json_body={"phoneNumber": phone, "pin": pin},
    )
    if status != 200 or not isinstance(data, dict) or not data.get("accessToken"):
        raise RuntimeError(f"Customer login failed (HTTP {status}): {data}")
    return str(data["accessToken"])


def login_admin(urls: dict[str, str]) -> str:
    email = os.getenv("AGENT_ADMIN_EMAIL", "agent.admin@local.test")
    password = os.getenv("AGENT_ADMIN_PASSWORD", "LocalAdmin123!")
    status, data = request_json(
        "POST",
        f"{urls['user']}/tokyo/group/ad-min/login",
        json_body={"email": email, "password": password},
    )
    if status != 200 or not isinstance(data, dict) or not data.get("accessToken"):
        raise RuntimeError(f"Admin login failed (HTTP {status}): {data}")
    return str(data["accessToken"])


def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def step_result(name: str, ok: bool, detail: Any = None) -> dict[str, Any]:
    entry: dict[str, Any] = {"step": name, "status": "PASS" if ok else "FAIL"}
    if detail is not None:
        entry["detail"] = detail
    return entry


def cmd_health(urls: dict[str, str]) -> tuple[bool, dict[str, Any]]:
    checks = {
        "discovery-server": f"{urls['discovery']}/",
        "user-services": f"{urls['user']}/v3/api-docs",
        "product-services": f"{urls['product']}/v3/api-docs",
        "cart-services": f"{urls['cart']}/v3/api-docs",
        "transaction-services": f"{urls['transaction']}/v3/api-docs",
        "payment-services": f"{urls['payment']}/v3/api-docs",
    }
    results: dict[str, Any] = {}
    all_ok = True
    for svc, url in checks.items():
        try:
            code, _ = request_json("GET", url)
            ok = 200 <= code < 300
            results[svc] = {"status": "PASS" if ok else "FAIL", "http": code, "url": url}
            if not ok:
                all_ok = False
        except requests.RequestException as exc:
            all_ok = False
            results[svc] = {"status": "FAIL", "error": type(exc).__name__, "url": url}
    return all_ok, {"command": "health", "ok": all_ok, "services": results}


def pick_product_and_unit(
    urls: dict[str, str], product_id: str | None
) -> tuple[str, str, float, int | None]:
    if not product_id:
        code, body = request_json("GET", f"{urls['product']}/tokyo/gropup/product")
        items = body.get("data", []) if isinstance(body, dict) else []
        if code != 200 or not items:
            raise RuntimeError(f"No products available from GET /product (HTTP {code})")
        available = [p for p in items if p.get("status") in {"AVAILABLE", "NEW"} and p.get("unitList")]
        chosen = available[0] if available else items[0]
        product_id = chosen["productId"]

    code, detail_resp = request_json("GET", f"{urls['product']}/tokyo/gropup/product/detail/{product_id}")
    if code != 200 or not isinstance(detail_resp, dict) or not detail_resp.get("data"):
        raise RuntimeError(f"Failed to load product detail for {product_id} (HTTP {code})")

    detail = detail_resp["data"]
    units = detail.get("unitList") or []
    valid_units = [u for u in units if u.get("id") and u.get("sellPrice") is not None]
    if not valid_units:
        raise RuntimeError(f"Product {product_id} has no selectable unitList entries with id/sellPrice")

    unit = valid_units[0]
    return product_id, str(unit["id"]), float(unit["sellPrice"]), detail.get("stock")


def detect_image_mime(data: bytes, path: Path) -> tuple[str, str]:
    """Detect image MIME type and canonical filename from magic bytes."""
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg", f"{path.stem}.jpg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png", f"{path.stem}.png"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp", f"{path.stem}.webp"
    raise ValueError(f"Unsupported image format (must be JPEG, PNG, or WebP): {path}")


def wait_for_payment_window(
    urls: dict[str, str], headers: dict[str, str], tx_id: str
) -> dict[str, Any]:
    for _ in range(20):
        p_code, p_body = request_json(
            "GET", f"{urls['payment']}/tokyo/gropup/payment/transaction/{tx_id}", headers=headers
        )
        if p_code == 200 and isinstance(p_body, dict) and p_body.get("data", {}).get("paymentId"):
            return p_body["data"]
        time.sleep(0.5)
    raise RuntimeError(f"Timed out waiting for payment window on transaction {tx_id}")


def cmd_flow_customer(
    urls: dict[str, str],
    product_id: str | None,
    qty: int,
    delivery_method: str = "PICKUP",
    channel_code: str | None = None,
    proof_file: str | None = None,
) -> tuple[bool, dict[str, Any]]:
    steps: list[dict[str, Any]] = []
    if qty <= 0:
        return False, {"command": "flow-customer", "ok": False, "steps": [step_result("validate_args", False, "--qty must be > 0")]}

    proof_path: Path | None = None
    proof_bytes: bytes | None = None
    proof_mime: str | None = None
    proof_filename: str | None = None
    if proof_file:
        proof_path = Path(proof_file).expanduser().resolve()
        if not proof_path.is_file():
            return False, {"command": "flow-customer", "ok": False, "steps": [step_result("validate_args", False, f"Proof file not found: {proof_file}")]}
        proof_bytes = proof_path.read_bytes()
        proof_mime, proof_filename = detect_image_mime(proof_bytes, proof_path)

    token = login_customer(urls)
    headers = auth_headers(token)
    steps.append(step_result("customer_login", True))

    clear_code, clear_body = request_json("DELETE", f"{urls['cart']}/tokyo/gropup/cart", headers=headers)
    if clear_code not in {200, 204, 404}:
        steps.append(step_result("clear_cart", False, {"http": clear_code, "body": clear_body}))
        return False, {"command": "flow-customer", "ok": False, "steps": steps}
    steps.append(step_result("clear_cart", True, {"http": clear_code}))

    pid, unit_id, unit_price, initial_stock = pick_product_and_unit(urls, product_id)
    steps.append(step_result("check_product", True, {"productId": pid, "unitId": unit_id, "sellPrice": unit_price, "initialStock": initial_stock}))

    add_code, add_body = request_json(
        "POST",
        f"{urls['cart']}/tokyo/gropup/cart",
        headers=headers,
        json_body={"productId": pid, "quantity": qty, "unit": [unit_id]},
    )
    if add_code not in {200, 201}:
        steps.append(step_result("add_to_cart", False, {"http": add_code, "body": add_body}))
        return False, {"command": "flow-customer", "ok": False, "steps": steps}
    steps.append(step_result("add_to_cart", True, {"http": add_code, "qty": qty}))

    tx_payload: dict[str, Any] = {"deliveryMethod": delivery_method}
    if channel_code:
        tx_payload["paymentChannelCode"] = channel_code

    tx_code, tx_body = request_json(
        "POST",
        f"{urls['transaction']}/tokyo/gropup/transaction",
        headers=headers,
        json_body=tx_payload,
    )
    tx_data = (tx_body.get("data") or {}) if isinstance(tx_body, dict) else {}
    tx_id = tx_data.get("transactionId")
    if tx_code != 201 or not tx_id:
        steps.append(step_result("checkout", False, {"http": tx_code, "body": tx_body}))
        return False, {"command": "flow-customer", "ok": False, "steps": steps}
    steps.append(step_result("checkout", True, {"transactionId": tx_id, "orderId": tx_data.get("orderId"), "deliveryMethod": tx_data.get("deliveryMethod")}))

    det_code, det_body = request_json(
        "GET",
        f"{urls['transaction']}/tokyo/gropup/transaction/{tx_id}",
        headers=headers,
    )
    det_data = (det_body.get("data") or {}) if isinstance(det_body, dict) else {}
    expected_total = round(unit_price * qty, 2)
    actual_total = float(det_data.get("grandTotal") or 0)
    total_ok = det_code == 200 and abs(actual_total - expected_total) < 0.01

    _, _, _, after_stock = pick_product_and_unit(urls, pid)
    steps.append(
        step_result(
            "verify_order_and_stock",
            total_ok,
            {
                "status": det_data.get("status"),
                "expectedGrandTotal": expected_total,
                "actualGrandTotal": actual_total,
                "stockBefore": initial_stock,
                "stockAfter": after_stock,
            },
        )
    )
    if not total_ok:
        return False, {"command": "flow-customer", "ok": False, "steps": steps}

    if channel_code or proof_file:
        payment_data = wait_for_payment_window(urls, headers, str(tx_id))
        payment_id = payment_data["paymentId"]
        effective_channel = channel_code or ("DANA" if proof_file else "QRIS_MAIN")

        m_code, m_body = request_json(
            "POST",
            f"{urls['payment']}/tokyo/gropup/payment/{payment_id}/method",
            headers=headers,
            json_body={"channelCode": effective_channel},
        )
        if m_code != 200:
            steps.append(step_result("select_payment_method", False, {"http": m_code, "body": m_body}))
            return False, {"command": "flow-customer", "ok": False, "steps": steps}
        steps.append(step_result("select_payment_method", True, {"paymentId": payment_id, "channelCode": effective_channel}))

        if proof_bytes is not None and proof_mime and proof_filename:
            up_code, up_body = request_json(
                "POST",
                f"{urls['payment']}/tokyo/gropup/payment/{payment_id}/proof",
                headers=headers,
                files={"file": (proof_filename, proof_bytes, proof_mime)},
            )
            up_data = (up_body.get("data") or {}) if isinstance(up_body, dict) else {}
            up_ok = up_code == 200 and bool(up_data.get("proofImageUrl"))
            steps.append(
                step_result(
                    "upload_transfer_proof",
                    up_ok,
                    {
                        "http": up_code,
                        "sizeBytes": len(proof_bytes),
                        "mime": proof_mime,
                        "proofImageUrl": up_data.get("proofImageUrl"),
                        "body": None if up_ok else up_body,
                    },
                )
            )
            if not up_ok:
                return False, {"command": "flow-customer", "ok": False, "steps": steps}

            dl_resp = requests.get(
                assert_local_url(f"{urls['payment']}{up_data['proofImageUrl']}"),
                headers=headers,
                timeout=TIMEOUT_SEC,
            )
            dl_ok = dl_resp.status_code == 200 and dl_resp.content == proof_bytes
            steps.append(step_result("verify_proof_download", dl_ok, {"http": dl_resp.status_code, "bytes": len(dl_resp.content)}))
            if not dl_ok:
                return False, {"command": "flow-customer", "ok": False, "steps": steps}

        c_code, c_body = request_json(
            "POST",
            f"{urls['payment']}/tokyo/gropup/payment/{payment_id}/confirm",
            headers=headers,
            json_body={"payerName": "Agent Customer", "note": "CLI E2E payment"},
        )
        c_data = (c_body.get("data") or {}) if isinstance(c_body, dict) else {}
        c_ok = c_code == 200 and c_data.get("status") == "WAITING_CONFIRMATION"
        steps.append(
            step_result(
                "confirm_payment",
                c_ok,
                {"http": c_code, "paymentId": payment_id, "paymentStatus": c_data.get("status"), "body": None if c_ok else c_body},
            )
        )
        return c_ok, {"command": "flow-customer", "ok": c_ok, "steps": steps}

    return total_ok, {"command": "flow-customer", "ok": total_ok, "steps": steps}


def create_and_confirm_customer_order(urls: dict[str, str]) -> str:
    cust_token = login_customer(urls)
    headers = auth_headers(cust_token)
    request_json("DELETE", f"{urls['cart']}/tokyo/gropup/cart", headers=headers)
    pid, unit_id, _, _ = pick_product_and_unit(urls, None)
    add_code, _ = request_json(
        "POST",
        f"{urls['cart']}/tokyo/gropup/cart",
        headers=headers,
        json_body={"productId": pid, "quantity": 1, "unit": [unit_id]},
    )
    if add_code not in {200, 201}:
        raise RuntimeError(f"Failed to seed cart for admin order test (HTTP {add_code})")

    tx_code, tx_body = request_json(
        "POST",
        f"{urls['transaction']}/tokyo/gropup/transaction",
        headers=headers,
        json_body={},
    )
    tx_id = (tx_body or {}).get("data", {}).get("transactionId")
    if tx_code != 201 or not tx_id:
        raise RuntimeError(f"Failed to create order for admin test (HTTP {tx_code})")

    # Wait briefly for Kafka to open the payment window in payment-services.
    payment_id = None
    for _ in range(10):
        p_code, p_body = request_json(
            "GET", f"{urls['payment']}/tokyo/gropup/payment/transaction/{tx_id}", headers=headers
        )
        if p_code == 200 and isinstance(p_body, dict) and p_body.get("data", {}).get("paymentId"):
            payment_id = p_body["data"]["paymentId"]
            break
        time.sleep(0.5)
    if not payment_id:
        raise RuntimeError(f"Timed out waiting for payment window on transaction {tx_id}")

    request_json(
        "POST",
        f"{urls['payment']}/tokyo/gropup/payment/{payment_id}/method",
        headers=headers,
        json_body={"channelCode": "QRIS_MAIN"},
    )
    c_code, c_body = request_json(
        "POST",
        f"{urls['payment']}/tokyo/gropup/payment/{payment_id}/confirm",
        headers=headers,
        json_body={"payerName": "Agent Customer", "note": "CLI E2E"},
    )
    if c_code != 200:
        raise RuntimeError(f"Customer confirm payment failed (HTTP {c_code}): {c_body}")
    return str(tx_id)


def cmd_flow_admin(urls: dict[str, str], order_id: str | None) -> tuple[bool, dict[str, Any]]:
    steps: list[dict[str, Any]] = []
    token = login_admin(urls)
    headers = auth_headers(token)
    steps.append(step_result("admin_login", True))

    # 1. Create & update a test product (and reset stock)
    cat_code, cat_body = request_json("GET", f"{urls['product']}/tokyo/gropup/category/list-category")
    brand_code, brand_body = request_json("GET", f"{urls['product']}/tokyo/gropup/brand/list-brand")
    cats = (cat_body or {}).get("data", []) if cat_code == 200 else []
    brands = (brand_body or {}).get("data", []) if brand_code == 200 else []

    if cats and brands:
        cat_id = cats[0]["id"]
        sub_code, sub_body = request_json("GET", f"{urls['product']}/tokyo/gropup/category/list-subcategory/{cat_id}")
        subs = (sub_body or {}).get("data", []) if sub_code == 200 else []
        sub_name = (subs[0].get("categoryName") or subs[0].get("name")) if subs else cats[0].get("categoryName")
        suffix = uuid.uuid4().hex[:6].upper()
        meta = {
            "name": f"Agent Test Item {suffix}",
            "sku": f"AGT-{suffix}",
            "stock": 10,
            "baseWeight": 100,
            "brand": brands[0]["id"],
            "category": cat_id,
            "subCategory": sub_name,
            "description": "Local E2E verification product",
            "unitList": [{"unit": "pcs", "convertQuantity": 1, "basePrice": 5000, "sellPrice": 7500}],
            "altTexts": [],
        }
        c_code, c_body = request_json(
            "POST",
            f"{urls['product']}/tokyo/gropup/ad-min/product",
            headers=headers,
            files={"metadata": (None, json.dumps(meta), "application/json")},
        )
        created_pid = (c_body or {}).get("data", {}).get("id") or (c_body or {}).get("data", {}).get("productId")
        if c_code in {200, 201} and created_pid:
            meta["stock"] = 1
            meta["description"] = "Local E2E verification product (updated)"
            u_code, u_body = request_json(
                "PUT",
                f"{urls['product']}/tokyo/gropup/ad-min/product/{created_pid}",
                headers=headers,
                files={"metadata": (None, json.dumps(meta), "application/json")},
            )
            prod_ok = u_code == 200
            steps.append(step_result("create_and_update_product", prod_ok, {"productId": created_pid, "updateHttp": u_code, "body": None if prod_ok else u_body}))
            if not prod_ok:
                return False, {"command": "flow-admin", "ok": False, "steps": steps}
        else:
            steps.append(step_result("create_and_update_product", False, {"http": c_code, "body": c_body}))
            return False, {"command": "flow-admin", "ok": False, "steps": steps}
    else:
        steps.append(step_result("create_and_update_product", False, "No existing category/brand found to create test product"))
        return False, {"command": "flow-admin", "ok": False, "steps": steps}

    # 2. List admin orders & verify payment/order status transition
    list_code, list_body = request_json(
        "GET",
        f"{urls['transaction']}/tokyo/gropup/ad-min/transaction/list",
        headers=headers,
        params={"currentPage": 1, "pageSize": 5},
    )
    if list_code != 200:
        steps.append(step_result("list_orders", False, {"http": list_code, "body": list_body}))
        return False, {"command": "flow-admin", "ok": False, "steps": steps}
    steps.append(step_result("list_orders", True, {"totalItems": (list_body or {}).get("data", {}).get("total_items")}))

    target_tx_id = order_id or create_and_confirm_customer_order(urls)
    p_code, p_body = request_json(
        "GET",
        f"{urls['payment']}/tokyo/gropup/ad-min/payment/transaction/{target_tx_id}",
        headers=headers,
    )
    p_data = ((p_body or {}).get("data") or {}) if isinstance(p_body, dict) else {}
    payment_id = p_data.get("paymentId")
    if p_code != 200 or not payment_id:
        steps.append(step_result("lookup_payment", False, {"http": p_code, "transactionId": target_tx_id, "body": p_body}))
        return False, {"command": "flow-admin", "ok": False, "steps": steps}

    app_code, app_body = request_json(
        "POST",
        f"{urls['payment']}/tokyo/gropup/ad-min/payment/{payment_id}/approve",
        headers=headers,
    )
    if app_code != 200:
        steps.append(step_result("approve_payment", False, {"http": app_code, "paymentId": payment_id, "body": app_body}))
        return False, {"command": "flow-admin", "ok": False, "steps": steps}

    # Wait briefly for Kafka PaymentCompletedEvent to transition transaction -> SUCCESS.
    tx_status = None
    for _ in range(10):
        t_code, t_body = request_json(
            "GET",
            f"{urls['transaction']}/tokyo/gropup/ad-min/transaction/{target_tx_id}",
            headers=headers,
        )
        if t_code == 200 and isinstance(t_body, dict):
            tx_status = t_body.get("data", {}).get("status")
            if tx_status == "SUCCESS":
                break
        time.sleep(0.5)

    transition_ok = tx_status == "SUCCESS"
    steps.append(
        step_result(
            "transition_order_status",
            transition_ok,
            {"transactionId": target_tx_id, "paymentId": payment_id, "paymentStatus": "PAID", "transactionStatus": tx_status},
        )
    )
    return transition_ok, {"command": "flow-admin", "ok": transition_ok, "steps": steps}


def cmd_check_rbac(urls: dict[str, str], role: str) -> tuple[bool, dict[str, Any]]:
    if role != "customer":
        return False, {"command": "check-rbac", "ok": False, "error": "check-rbac requires --as customer"}
    token = login_customer(urls)
    headers = auth_headers(token)
    probes = [
        ("GET", f"{urls['transaction']}/tokyo/gropup/ad-min/transaction/list", None),
        ("GET", f"{urls['payment']}/tokyo/gropup/ad-min/payment/inbox", None),
        ("POST", f"{urls['user']}/tokyo/group/ad-min/voucher/list", {"currentPage": 0, "pageSize": 5}),
    ]
    results = []
    all_ok = True
    for method, url, body in probes:
        code, _ = request_json(method, url, headers=headers, json_body=body)
        ok = code == 403
        if not ok:
            all_ok = False
        results.append({"method": method, "url": url, "http": code, "status": "PASS" if ok else "FAIL"})
    return all_ok, {"command": "check-rbac", "ok": all_ok, "probes": results}


def cmd_catalog(urls: dict[str, str], args: argparse.Namespace) -> tuple[bool, dict[str, Any]]:
    if args.role != "admin":
        raise ValueError(f"{args.command} requires --as admin")

    url = f"{urls['product']}/tokyo/gropup/ad-min/{args.resource}"
    if args.method == "PUT":
        url = f"{url}/{args.id}"

    body = None
    files = None
    if args.resource == "product":
        metadata = json.loads(args.file.read_text(encoding="utf-8-sig"))
        if not isinstance(metadata, dict):
            raise ValueError("Product metadata file must contain a single JSON object")
        files = [("metadata", (None, json.dumps(metadata), "application/json"))]
        for path in args.image:
            image_data = path.read_bytes()
            content_type, filename = detect_image_mime(image_data, path)
            files.append(("images", (filename, image_data, content_type)))
    else:
        name = args.name.strip()
        if not 1 <= len(name) <= 255:
            raise ValueError("Name must contain 1 to 255 characters")
        body = {"name": name}
        if args.resource == "category" and args.method == "POST" and args.parent_id:
            body["parent_id"] = str(args.parent_id)

    status, response = request_json(
        args.method,
        url,
        headers=auth_headers(login_admin(urls)),
        json_body=body,
        files=files,
    )
    ok = 200 <= status < 300
    result = {"command": args.command, "ok": ok, "http": status}
    if isinstance(response, dict):
        result.update(response if "raw" in response else {
            "message": response.get("message"),
            "data": response.get("data"),
        })
    return ok, result


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Tokyo GO local-only verification and catalog admin CLI")
    parser.add_argument("--as", dest="role", choices=["customer", "admin"], default="customer", help="Role context for auth")
    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("health", help="Check local microservices health")

    fc = sub.add_parser("flow-customer", help="Run Customer E2E flow")
    fc.add_argument("--product-id", default=None, help="Optional product UUID (defaults to first available)")
    fc.add_argument("--qty", type=int, default=1, help="Quantity to order (default: 1)")
    fc.add_argument("--delivery-method", default="PICKUP", choices=["PICKUP", "LOCAL_DELIVERY", "OUTSIDE_DELIVERY"], help="Delivery method (default: PICKUP)")
    fc.add_argument("--channel", default=None, help="Optional payment channel code (e.g. BNI, SEABANK, DANA, OVO, QRIS_MAIN, COD, TOKYO_POINT)")
    fc.add_argument("--proof-file", default=None, help="Optional transfer proof screenshot file path (JPEG/PNG/WebP <= 2MB)")

    fa = sub.add_parser("flow-admin", help="Run Admin E2E flow")
    fa.add_argument("--order-id", default=None, help="Optional existing transaction UUID to approve")

    sub.add_parser("check-rbac", help="Verify customer token gets 403 on admin endpoints")

    for resource in ("brand", "category"):
        create = sub.add_parser(f"create-{resource}", help=f"Create a {resource} as admin")
        create.set_defaults(resource=resource, method="POST")
        create.add_argument("--name", required=True)
        if resource == "category":
            create.add_argument("--parent-id", type=uuid.UUID, help="Parent category UUID for a subcategory")

        update = sub.add_parser(f"update-{resource}", help=f"Rename a {resource} as admin")
        update.set_defaults(resource=resource, method="PUT")
        update.add_argument("--id", type=uuid.UUID, required=True)
        update.add_argument("--name", required=True)

    product = sub.add_parser("create-product", help="Create a product as admin")
    product.set_defaults(resource="product", method="POST")
    product.add_argument("--file", type=Path, required=True, help="Product metadata JSON file")
    product.add_argument("--image", type=Path, action="append", default=[], help="Optional JPEG, PNG, or WebP (repeat for multiple images)")
    return parser


def main() -> int:
    load_env_local()
    args = build_parser().parse_args()
    try:
        urls = base_urls()
        if args.command == "health":
            ok, payload = cmd_health(urls)
        elif args.command == "flow-customer":
            ok, payload = cmd_flow_customer(
                urls,
                args.product_id,
                args.qty,
                delivery_method=args.delivery_method,
                channel_code=args.channel,
                proof_file=args.proof_file,
            )
        elif args.command == "flow-admin":
            ok, payload = cmd_flow_admin(urls, args.order_id)
        elif args.command == "check-rbac":
            ok, payload = cmd_check_rbac(urls, args.role)
        else:
            ok, payload = cmd_catalog(urls, args)
    except (OSError, ValueError, RuntimeError) as exc:
        ok = False
        payload = {"command": args.command, "ok": False, "error": str(exc)}

    print(json.dumps(payload, separators=(",", ":")))
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
