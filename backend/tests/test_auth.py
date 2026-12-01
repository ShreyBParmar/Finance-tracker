from fastapi.testclient import TestClient

from tests.conftest import auth_headers, register_and_login


def test_register_and_duplicate_email_prevention(client: TestClient) -> None:
    data = register_and_login(client, email="user1@example.com")
    assert data["access_token"]
    assert data["user"]["email"] == "user1@example.com"
    assert "password_hash" not in data["user"]

    dup = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Duplicate User",
            "email": "user1@example.com",
            "password": "StrongPass1!",
            "confirm_password": "StrongPass1!",
        },
    )
    assert dup.status_code == 409


def test_login_invalid_credentials_and_protected_route(client: TestClient) -> None:
    register_and_login(client, email="user2@example.com")

    bad_login = client.post(
        "/api/v1/auth/login",
        json={"email": "user2@example.com", "password": "WrongPassword1!"},
    )
    assert bad_login.status_code == 401

    good_login = client.post(
        "/api/v1/auth/login",
        json={"email": "user2@example.com", "password": "StrongPass1!"},
    )
    assert good_login.status_code == 200
    token = good_login.json()["access_token"]

    unauth = client.get("/api/v1/auth/me")
    assert unauth.status_code == 401

    me = client.get("/api/v1/auth/me", headers=auth_headers(token))
    assert me.status_code == 200
    assert me.json()["email"] == "user2@example.com"


def test_forgot_and_reset_password_flow(client: TestClient) -> None:
    register_and_login(client, email="reset@example.com")

    forgot = client.post("/api/v1/auth/forgot-password", json={"email": "reset@example.com"})
    assert forgot.status_code == 200
    reset_token = forgot.json()["reset_token"]
    assert reset_token

    reset = client.post(
        "/api/v1/auth/reset-password",
        json={
            "token": reset_token,
            "new_password": "NewStrongPass2@",
            "confirm_password": "NewStrongPass2@",
        },
    )
    assert reset.status_code == 200

    old_login = client.post(
        "/api/v1/auth/login",
        json={"email": "reset@example.com", "password": "StrongPass1!"},
    )
    assert old_login.status_code == 401

    new_login = client.post(
        "/api/v1/auth/login",
        json={"email": "reset@example.com", "password": "NewStrongPass2@"},
    )
    assert new_login.status_code == 200
