from datetime import date

from fastapi.testclient import TestClient

from tests.conftest import auth_headers, register_and_login


def test_budget_calculations_and_deduped_alerts(client: TestClient) -> None:
    user = register_and_login(client, email="budget@example.com")
    headers = auth_headers(user["access_token"])
    today = date.today()

    cats = client.get("/api/v1/categories?transaction_type=expense", headers=headers).json()
    food_cat = next(c for c in cats if c["name"] == "Food")

    # Create Food budget of 5000
    b_resp = client.post(
        "/api/v1/budgets",
        headers=headers,
        json={"category_id": food_cat["id"], "amount": "5000.00", "month": today.month, "year": today.year},
    )
    assert b_resp.status_code == 201

    # Spend 3800 (76%) -> should trigger 75% alert once
    client.post(
        "/api/v1/transactions",
        headers=headers,
        json={
            "title": "Groceries",
            "amount": "3800.00",
            "transaction_type": "expense",
            "category_id": food_cat["id"],
            "payment_method": "upi",
            "transaction_date": today.isoformat(),
        },
    )

    overview = client.get(f"/api/v1/budgets/overview?month={today.month}&year={today.year}", headers=headers).json()
    assert len(overview["category_budgets"]) == 1
    food_budget = overview["category_budgets"][0]
    assert food_budget["spent_amount"] == "3800.00"
    assert food_budget["remaining_amount"] == "1200.00"
    assert food_budget["usage_percentage"] == "76.0"

    # Spend 100 more (still 78%) -> should not create duplicate 75% alert
    client.post(
        "/api/v1/transactions",
        headers=headers,
        json={
            "title": "Snack",
            "amount": "100.00",
            "transaction_type": "expense",
            "category_id": food_cat["id"],
            "payment_method": "cash",
            "transaction_date": today.isoformat(),
        },
    )

    notifs = client.get("/api/v1/notifications", headers=headers).json()
    assert len(notifs["items"]) == 1
    assert "75%" in notifs["items"][0]["title"]

    # Mark all read
    client.patch("/api/v1/notifications/read-all", headers=headers)
    notifs_after = client.get("/api/v1/notifications", headers=headers).json()
    assert notifs_after["unread_count"] == 0


def test_savings_goals_and_contributions(client: TestClient) -> None:
    user = register_and_login(client, email="savings@example.com")
    headers = auth_headers(user["access_token"])

    goal_resp = client.post(
        "/api/v1/savings-goals",
        headers=headers,
        json={"goal_name": "Buy Laptop", "target_amount": "80000.00"},
    )
    assert goal_resp.status_code == 201
    goal_id = goal_resp.json()["id"]

    contrib = client.post(
        f"/api/v1/savings-goals/{goal_id}/contributions",
        headers=headers,
        json={"amount": "30000.00", "contribution_date": date.today().isoformat(), "note": "Bonus"},
    )
    assert contrib.status_code == 201

    goals = client.get("/api/v1/savings-goals", headers=headers).json()
    assert goals[0]["current_saved"] == "30000.00"
    assert goals[0]["remaining_amount"] == "50000.00"
    assert goals[0]["progress_percentage"] == "37.5"
    assert goals[0]["is_completed"] is False

    # Complete the goal
    client.post(
        f"/api/v1/savings-goals/{goal_id}/contributions",
        headers=headers,
        json={"amount": "50000.00", "contribution_date": date.today().isoformat()},
    )
    goals_done = client.get("/api/v1/savings-goals", headers=headers).json()
    assert goals_done[0]["is_completed"] is True

    notifs = client.get("/api/v1/notifications", headers=headers).json()
    assert any("Completed" in n["title"] for n in notifs["items"])
