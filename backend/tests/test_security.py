"""Security fix verification tests for The Menopause Reset Kit.

Covers:
- SECURITY FIX 1: JWT_SECRET from env only (no hardcoded fallback) -> old-secret tokens rejected
- SECURITY FIX 2: /api/chat rate limiting (6/min, 40/day) -> 429 with friendly detail
- SECURITY FIX 3: /api/symptoms Pydantic range validation -> 422 on out-of-range
- REGRESSION: login with new secret works, 401 on protected routes without token
"""
import datetime as dt
import uuid

import jwt
import requests

OLD_WEAK_SECRET = "menoreset-dev-secret-change-in-prod-9f8a7b6c"


# ------------- SECURITY FIX 1: JWT secret from env, no fallback -------------
class TestJwtSecretFix:
    def test_login_issues_token_signed_with_new_secret(self, api_client, base_url):
        """Login works after fix; returned token decodes with the env JWT_SECRET."""
        r = api_client.post(
            f"{base_url}/api/auth/login",
            json={"email": "sara@example.com", "password": "password123"},
            timeout=15,
        )
        assert r.status_code == 200, r.text
        token = r.json()["token"]
        # Token must NOT be decodable with the old weak secret
        try:
            jwt.decode(token, OLD_WEAK_SECRET, algorithms=["HS256"])
            raise AssertionError("New token decodes with OLD weak secret - secret not rotated!")
        except jwt.InvalidSignatureError:
            pass  # expected: signed with a different (env) secret

    def test_me_works_with_fresh_token(self, base_url, auth_headers):
        r = requests.get(f"{base_url}/api/auth/me", headers=auth_headers, timeout=15)
        assert r.status_code == 200
        assert r.json()["email"] == "sara@example.com"
        assert r.json()["name"] == "Sara"

    def test_old_weak_secret_token_rejected_401(self, api_client, base_url):
        """SECURITY FIX 1b: token forged with the old hardcoded secret must be rejected."""
        forged = jwt.encode(
            {
                "sub": "user_6128ffede7b0",
                "iat": dt.datetime.now(dt.timezone.utc),
                "exp": dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=30),
            },
            OLD_WEAK_SECRET,
            algorithm="HS256",
        )
        r = api_client.get(
            f"{base_url}/api/auth/me",
            headers={"Authorization": f"Bearer {forged}"},
            timeout=15,
        )
        assert r.status_code == 401, f"Forged old-secret token accepted: {r.status_code} {r.text}"

    def test_garbage_token_rejected_401(self, api_client, base_url):
        r = api_client.get(
            f"{base_url}/api/auth/me",
            headers={"Authorization": "Bearer not.a.token"},
            timeout=15,
        )
        assert r.status_code == 401


# ------------- SECURITY FIX 2: /api/chat rate limiting -------------
class TestChatRateLimit:
    def test_chat_requires_auth(self, api_client, base_url):
        r = api_client.post(f"{base_url}/api/chat", json={"message": "hi"}, timeout=15)
        assert r.status_code == 401

    def test_chat_empty_message_400(self, base_url, auth_headers):
        r = requests.post(
            f"{base_url}/api/chat", json={"message": "   "}, headers=auth_headers, timeout=15
        )
        assert r.status_code == 400

    def test_chat_too_long_400(self, base_url, auth_headers):
        r = requests.post(
            f"{base_url}/api/chat",
            json={"message": "x" * 2001},
            headers=auth_headers,
            timeout=15,
        )
        assert r.status_code == 400

    def test_seventh_message_in_a_minute_returns_429(self, base_url, auth_headers):
        """Send 7 rapid authenticated chat requests; request #7 must be HTTP 429
        with a friendly detail message. Streamed responses are closed early so
        the LLM stream does not slow the test (user message is already counted
        before streaming starts)."""
        statuses = []
        detail = None
        for i in range(7):
            r = requests.post(
                f"{base_url}/api/chat",
                json={"message": f"TEST rate probe {i + 1}"},
                headers=auth_headers,
                timeout=60,
                stream=True,
            )
            statuses.append(r.status_code)
            if r.status_code == 429:
                detail = r.json().get("detail", "")
            r.close()

        assert 429 in statuses, f"No 429 among 7 rapid chat requests: {statuses}"
        first_429 = statuses.index(429)
        assert all(s == 200 for s in statuses[:first_429]), (
            f"Requests before the limit should succeed: {statuses}"
        )
        assert detail, "429 response missing friendly detail"
        assert any(
            phrase in detail
            for phrase in ("Slow down", "today's limit", "Try again")
        ), f"Unfriendly 429 detail: {detail!r}"


# ------------- SECURITY FIX 3: /api/symptoms range validation -------------
class TestSymptomValidation:
    def _post(self, base_url, auth_headers, **overrides):
        payload = {"date": dt.date.today().isoformat()}
        payload.update(overrides)
        return requests.post(
            f"{base_url}/api/symptoms", json=payload, headers=auth_headers, timeout=15
        )

    def test_valid_values_accepted_200(self, base_url, auth_headers):
        r = self._post(
            base_url, auth_headers,
            hot_flashes=3, sleep_score=7, mood=8, energy=6, weight=67.5, notes="TEST valid",
        )
        assert r.status_code == 200, r.text
        assert r.json()["mood"] == 8

    def test_mood_out_of_range_422(self, base_url, auth_headers):
        r = self._post(base_url, auth_headers, mood=999)
        assert r.status_code == 422, f"Expected 422, got {r.status_code}: {r.text[:200]}"

    def test_mood_zero_422(self, base_url, auth_headers):
        assert self._post(base_url, auth_headers, mood=0).status_code == 422

    def test_hot_flashes_over_max_422(self, base_url, auth_headers):
        assert self._post(base_url, auth_headers, hot_flashes=51).status_code == 422

    def test_sleep_score_out_of_range_422(self, base_url, auth_headers):
        assert self._post(base_url, auth_headers, sleep_score=0).status_code == 422
        assert self._post(base_url, auth_headers, sleep_score=11).status_code == 422

    def test_energy_out_of_range_422(self, base_url, auth_headers):
        assert self._post(base_url, auth_headers, energy=99).status_code == 422

    def test_weight_out_of_range_422(self, base_url, auth_headers):
        assert self._post(base_url, auth_headers, weight=500).status_code == 422
        assert self._post(base_url, auth_headers, weight=10).status_code == 422

    def test_notes_over_max_length_422(self, base_url, auth_headers):
        assert self._post(base_url, auth_headers, notes="n" * 1001).status_code == 422

    def test_boundary_values_accepted(self, base_url, auth_headers):
        r = self._post(
            base_url, auth_headers,
            hot_flashes=0, sleep_score=1, mood=1, energy=1, weight=67.5,
        )
        assert r.status_code == 200, r.text
        r2 = self._post(base_url, auth_headers, hot_flashes=50, mood=10, energy=10, sleep_score=10)
        assert r2.status_code == 200, r2.text


# ------------- REGRESSION: auth flows still work -------------
class TestAuthRegression:
    def test_signup_still_works(self, api_client, base_url):
        email = f"TEST_sec_{uuid.uuid4().hex[:8]}@example.com"
        r = api_client.post(
            f"{base_url}/api/auth/signup",
            json={"email": email, "password": "pw-test-123", "name": "Sec Tester"},
            timeout=15,
        )
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["token"] and body["user"]["email"] == email.lower()
        # /me works with the new user's token
        r2 = requests.get(
            f"{base_url}/api/auth/me",
            headers={"Authorization": f"Bearer {body['token']}"},
            timeout=15,
        )
        assert r2.status_code == 200 and r2.json()["email"] == email.lower()

    def test_protected_routes_401_without_token(self, api_client, base_url):
        for path in ("/api/rituals", "/api/progress", "/api/symptoms", "/api/grocery", "/api/chat/history"):
            r = api_client.get(f"{base_url}{path}", timeout=15)
            assert r.status_code == 401, f"{path} returned {r.status_code} without token"
