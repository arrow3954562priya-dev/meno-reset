"""Backend API tests for The Menopause Reset Kit"""
import uuid
import datetime as dt
import requests


# ------------- Auth -------------
class TestAuth:
    def test_root(self, api_client, base_url):
        r = api_client.get(f"{base_url}/api/", timeout=15)
        assert r.status_code == 200
        assert "message" in r.json()

    def test_login_seeded_demo(self, api_client, base_url):
        r = api_client.post(
            f"{base_url}/api/auth/login",
            json={"email": "sara@example.com", "password": "password123"},
            timeout=15,
        )
        assert r.status_code == 200
        body = r.json()
        assert "token" in body and body["token"]
        assert body["user"]["email"] == "sara@example.com"
        assert body["user"]["name"] == "Sara"

    def test_login_wrong_password(self, api_client, base_url):
        r = api_client.post(
            f"{base_url}/api/auth/login",
            json={"email": "sara@example.com", "password": "wrong"},
            timeout=15,
        )
        assert r.status_code == 401

    def test_me_requires_auth(self, api_client, base_url):
        r = api_client.get(f"{base_url}/api/auth/me", timeout=15)
        assert r.status_code == 401

    def test_me_with_token(self, api_client, base_url, auth_headers):
        r = requests.get(f"{base_url}/api/auth/me", headers=auth_headers, timeout=15)
        assert r.status_code == 200
        assert r.json()["email"] == "sara@example.com"

    def test_signup_and_duplicate(self, api_client, base_url):
        email = f"TEST_{uuid.uuid4().hex[:8]}@example.com"
        payload = {"email": email, "password": "pw-test-123", "name": "Tester"}
        r = api_client.post(f"{base_url}/api/auth/signup", json=payload, timeout=15)
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["user"]["email"] == email.lower()
        assert body["token"]

        # Verify /me works with returned token
        r2 = requests.get(
            f"{base_url}/api/auth/me",
            headers={"Authorization": f"Bearer {body['token']}"},
            timeout=15,
        )
        assert r2.status_code == 200
        assert r2.json()["email"] == email.lower()

        # Duplicate signup -> 400
        dup = api_client.post(f"{base_url}/api/auth/signup", json=payload, timeout=15)
        assert dup.status_code == 400

    def test_session_endpoint_rejects_invalid(self, api_client, base_url):
        r = api_client.post(
            f"{base_url}/api/auth/session",
            json={"session_id": "invalid_session_xyz"},
            timeout=20,
        )
        # Should return 401 (invalid session)
        assert r.status_code == 401


# ------------- Rituals -------------
class TestRituals:
    def test_rituals_requires_auth(self, api_client, base_url):
        r = api_client.get(f"{base_url}/api/rituals", timeout=15)
        assert r.status_code == 401

    def test_toggle_and_fetch_ritual(self, base_url, auth_headers):
        today = dt.date.today().isoformat()
        rid = f"TEST_ritual_{uuid.uuid4().hex[:6]}"
        payload = {"module_id": 1, "ritual_id": rid, "date": today, "checked": True}
        r = requests.post(
            f"{base_url}/api/rituals/toggle", json=payload, headers=auth_headers, timeout=15
        )
        assert r.status_code == 200
        assert r.json().get("ok") is True

        # GET for today -> should include our entry
        r2 = requests.get(
            f"{base_url}/api/rituals?d={today}", headers=auth_headers, timeout=15
        )
        assert r2.status_code == 200
        data = r2.json()
        assert data["date"] == today
        found = [e for e in data["entries"] if e["ritual_id"] == rid]
        assert len(found) == 1
        assert found[0]["checked"] is True

        # Toggle off
        payload["checked"] = False
        r3 = requests.post(
            f"{base_url}/api/rituals/toggle", json=payload, headers=auth_headers, timeout=15
        )
        assert r3.status_code == 200
        r4 = requests.get(
            f"{base_url}/api/rituals?d={today}", headers=auth_headers, timeout=15
        )
        found = [e for e in r4.json()["entries"] if e["ritual_id"] == rid]
        assert found[0]["checked"] is False


# ------------- Progress -------------
class TestProgress:
    def test_progress_requires_auth(self, api_client, base_url):
        r = api_client.get(f"{base_url}/api/progress", timeout=15)
        assert r.status_code == 401

    def test_progress_structure(self, base_url, auth_headers):
        r = requests.get(f"{base_url}/api/progress", headers=auth_headers, timeout=15)
        assert r.status_code == 200
        data = r.json()
        assert "modules" in data and isinstance(data["modules"], list)
        assert "streak" in data and isinstance(data["streak"], int)
        assert "day_number" in data and data["day_number"] >= 1

    def test_module_mark_complete(self, base_url, auth_headers):
        r = requests.post(
            f"{base_url}/api/progress/module",
            json={"module_id": 2, "completed": True},
            headers=auth_headers,
            timeout=15,
        )
        assert r.status_code == 200

        r2 = requests.get(f"{base_url}/api/progress", headers=auth_headers, timeout=15)
        mods = r2.json()["modules"]
        m2 = [m for m in mods if m.get("module_id") == 2]
        assert len(m2) == 1 and m2[0]["completed"] is True

        # Reset
        requests.post(
            f"{base_url}/api/progress/module",
            json={"module_id": 2, "completed": False},
            headers=auth_headers,
            timeout=15,
        )


# ------------- Symptoms -------------
class TestSymptoms:
    def test_symptoms_require_auth(self, api_client, base_url):
        r = api_client.get(f"{base_url}/api/symptoms", timeout=15)
        assert r.status_code == 401

    def test_upsert_and_history(self, base_url, auth_headers):
        today = dt.date.today().isoformat()
        payload = {
            "date": today,
            "hot_flashes": 3,
            "sleep_score": 7,
            "mood": 8,
            "energy": 6,
            "weight": 67.5,
            "notes": "TEST entry",
        }
        r = requests.post(
            f"{base_url}/api/symptoms", json=payload, headers=auth_headers, timeout=15
        )
        assert r.status_code == 200
        body = r.json()
        assert body["hot_flashes"] == 3
        assert body["sleep_score"] == 7

        # Upsert again with changed value
        payload["mood"] = 9
        r2 = requests.post(
            f"{base_url}/api/symptoms", json=payload, headers=auth_headers, timeout=15
        )
        assert r2.status_code == 200 and r2.json()["mood"] == 9

        # Today endpoint
        rt = requests.get(
            f"{base_url}/api/symptoms/today", headers=auth_headers, timeout=15
        )
        assert rt.status_code == 200
        assert rt.json()["mood"] == 9

        # History
        rh = requests.get(
            f"{base_url}/api/symptoms?days=30", headers=auth_headers, timeout=15
        )
        assert rh.status_code == 200
        hist = rh.json()
        assert isinstance(hist, list)
        dates = [h["date"] for h in hist]
        assert today in dates


# ------------- Grocery -------------
class TestGrocery:
    def test_grocery_requires_auth(self, api_client, base_url):
        r = api_client.get(f"{base_url}/api/grocery", timeout=15)
        assert r.status_code == 401

    def test_toggle_and_fetch(self, base_url, auth_headers):
        item = f"TEST_item_{uuid.uuid4().hex[:6]}"
        r = requests.post(
            f"{base_url}/api/grocery/toggle",
            json={"week": 1, "item": item, "checked": True},
            headers=auth_headers,
            timeout=15,
        )
        assert r.status_code == 200
        r2 = requests.get(f"{base_url}/api/grocery", headers=auth_headers, timeout=15)
        assert r2.status_code == 200
        docs = r2.json()
        found = [d for d in docs if d.get("item") == item]
        assert len(found) == 1 and found[0]["checked"] is True

        # Untick
        requests.post(
            f"{base_url}/api/grocery/toggle",
            json={"week": 1, "item": item, "checked": False},
            headers=auth_headers,
            timeout=15,
        )
        r3 = requests.get(f"{base_url}/api/grocery", headers=auth_headers, timeout=15)
        found = [d for d in r3.json() if d.get("item") == item]
        assert found[0]["checked"] is False
