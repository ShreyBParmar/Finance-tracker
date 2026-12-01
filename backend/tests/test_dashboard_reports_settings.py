from datetime import date

from fastapi.testclient import TestClient

from tests.conftest import auth_headers, register_and_login


def test_dashboard_and_reports_and_exports(client: TestClient) -> None:
    user = register_and_login(client, email="reports@example.com")
    headers = auth_headers(user["access_token"])
    today = date.today()

    cats = client.get("/api/v1/categories", headers=headers).json()
    salary_cat = next(c for c in cats if c["name"] == "Salary")
    food_cat = next(c for c in cats if c["name"] == "Food")

    client.post(
        "/api/v1/transactions",
        headers=headers,
        json={
            "title": "Monthly Salary",
            "amount": "50000.00",
            "transaction_type": "income",
            "category_id": salary_cat["id"],
            "payment_method": "bank_transfer",
            "transaction_date": today.isoformat(),
        },
    )
    client.post(
        "/api/v1/transactions",
        headers=headers,
        json={
            "title": "Dinner",
            "amount": "1200.00",
            "transaction_type": "expense",
            "category_id": food_cat["id"],
            "payment_method": "upi",
            "transaction_date": today.isoformat(),
        },
    )

    summary = client.get("/api/v1/dashboard/summary?preset=this_month", headers=headers).json()
    assert summary["total_income"] == "50000.00"
    assert summary["total_expenses"] == "1200.00"
    assert summary["current_balance"] == "48800.00"

    breakdown = client.get("/api/v1/dashboard/expense-breakdown?preset=this_month", headers=headers).json()
    assert breakdown["items"][0]["category_name"] == "Food"
    assert breakdown["items"][0]["percentage"] == "100.0"

    monthly = client.get(f"/api/v1/reports/monthly?month={today.month}&year={today.year}", headers=headers).json()
    assert monthly["net_savings"] == "48800.00"

    csv_resp = client.get("/api/v1/reports/export/csv", headers=headers)
    assert csv_resp.status_code == 200
    assert "Monthly Salary" in csv_resp.text

    pdf_resp = client.get("/api/v1/reports/export/pdf", headers=headers)
    assert pdf_resp.status_code == 200
    assert pdf_resp.content.startswith(b"%PDF")


def test_settings_updates(client: TestClient) -> None:
    user = register_and_login(client, email="settings@example.com")
    headers = auth_headers(user["access_token"])

    pref = client.put(
        "/api/v1/settings/preferences",
        headers=headers,
        json={"preferred_currency": "USD", "theme": "dark"},
    )
    assert pref.status_code == 200
    assert pref.json()["preferred_currency"] == "USD"
    assert pref.json()["theme"] == "dark"

    pwd = client.put(
        "/api/v1/settings/password",
        headers=headers,
        json={
            "current_password": "StrongPass1!",
            "new_password": "EvenStronger2@",
            "confirm_password": "EvenStronger2@",
        },
    )
    assert pwd.status_code == 200
