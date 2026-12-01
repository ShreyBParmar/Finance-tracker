from datetime import date

from fastapi.testclient import TestClient

from tests.conftest import auth_headers, register_and_login


def test_transaction_crud_and_cross_user_isolation(client: TestClient) -> None:
    user_a = register_and_login(client, email="a@example.com")
    user_b = register_and_login(client, email="b@example.com")
    headers_a = auth_headers(user_a["access_token"])
    headers_b = auth_headers(user_b["access_token"])

    cats_a = client.get("/api/v1/categories", headers=headers_a).json()
    expense_cat = next(c for c in cats_a if c["transaction_type"] == "expense" and c["name"] == "Food")
    income_cat = next(c for c in cats_a if c["transaction_type"] == "income" and c["name"] == "Salary")

    # Mismatched category type rejected
    bad_tx = client.post(
        "/api/v1/transactions",
        headers=headers_a,
        json={
            "title": "Lunch",
            "amount": "250.50",
            "transaction_type": "expense",
            "category_id": income_cat["id"],
            "payment_method": "upi",
            "transaction_date": date.today().isoformat(),
        },
    )
    assert bad_tx.status_code == 400

    # Create valid expense
    create_resp = client.post(
        "/api/v1/transactions",
        headers=headers_a,
        json={
            "title": "Grocery Run",
            "amount": "1250.75",
            "transaction_type": "expense",
            "category_id": expense_cat["id"],
            "payment_method": "upi",
            "transaction_date": date.today().isoformat(),
            "description": "Weekly groceries",
        },
    )
    assert create_resp.status_code == 201
    tx_id = create_resp.json()["id"]

    # Cross-user access blocked
    assert client.get(f"/api/v1/transactions/{tx_id}", headers=headers_b).status_code == 404
    assert (
        client.put(f"/api/v1/transactions/{tx_id}", headers=headers_b, json={"title": "Hacked"}).status_code
        == 404
    )
    assert client.delete(f"/api/v1/transactions/{tx_id}", headers=headers_b).status_code == 404

    # Update transaction
    upd = client.put(
        f"/api/v1/transactions/{tx_id}",
        headers=headers_a,
        json={"title": "Supermarket", "amount": "1500.00"},
    )
    assert upd.status_code == 200
    assert upd.json()["amount"] == "1500.00"

    # Delete transaction
    dele = client.delete(f"/api/v1/transactions/{tx_id}", headers=headers_a)
    assert dele.status_code == 200
    assert client.get(f"/api/v1/transactions/{tx_id}", headers=headers_a).status_code == 404


def test_category_ownership_and_safe_deletion(client: TestClient) -> None:
    user_a = register_and_login(client, email="cat_a@example.com")
    headers_a = auth_headers(user_a["access_token"])

    cat_resp = client.post(
        "/api/v1/categories",
        headers=headers_a,
        json={"name": "Coffee", "transaction_type": "expense", "icon": "coffee", "color": "#a16207"},
    )
    assert cat_resp.status_code == 201
    coffee_id = cat_resp.json()["id"]

    cats = client.get("/api/v1/categories?transaction_type=expense", headers=headers_a).json()
    other_exp = next(c for c in cats if c["name"] == "Other Expenses")

    # Attach a transaction to Coffee
    client.post(
        "/api/v1/transactions",
        headers=headers_a,
        json={
            "title": "Latte",
            "amount": "200.00",
            "transaction_type": "expense",
            "category_id": coffee_id,
            "payment_method": "cash",
            "transaction_date": date.today().isoformat(),
        },
    )

    # Deleting without reassignment fails
    fail_del = client.delete(f"/api/v1/categories/{coffee_id}", headers=headers_a)
    assert fail_del.status_code == 400

    # Deleting with reassignment succeeds
    ok_del = client.delete(
        f"/api/v1/categories/{coffee_id}?reassign_to_category_id={other_exp['id']}",
        headers=headers_a,
    )
    assert ok_del.status_code == 200
