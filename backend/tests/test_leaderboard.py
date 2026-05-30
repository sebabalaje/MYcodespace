"""Backend API tests for Space Shooter leaderboard endpoints."""
import os
import pytest
import requests

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://difficulty-evolve.preview.emergentagent.com').rstrip('/')


@pytest.fixture
def api_client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


# --- Health / root ---
class TestHealth:
    def test_root(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/")
        assert r.status_code == 200
        assert r.json().get("message") == "Hello World"


# --- Score submission & leaderboard ---
class TestScores:
    def test_submit_score_and_persist(self, api_client):
        payload = {
            "player_name": "TEST_P1",
            "score": 1234,
            "survival_time": 45.6,
            "enemies_killed": 20,
        }
        r = api_client.post(f"{BASE_URL}/api/scores", json=payload)
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["player_name"] == "TEST_P1"
        assert data["score"] == 1234
        assert data["enemies_killed"] == 20
        assert data["survival_time"] == 45.6
        assert "id" in data
        assert "timestamp" in data
        # Mongo _id must NOT leak
        assert "_id" not in data

    def test_leaderboard_returns_sorted_desc(self, api_client):
        # seed 3 different scores
        for s in [50, 500, 200]:
            api_client.post(f"{BASE_URL}/api/scores", json={
                "player_name": f"TEST_S{s}",
                "score": s,
                "survival_time": 10.0,
                "enemies_killed": s // 10,
            })
        r = api_client.get(f"{BASE_URL}/api/leaderboard?limit=10")
        assert r.status_code == 200
        scores = r.json()
        assert isinstance(scores, list)
        assert len(scores) > 0
        score_values = [s["score"] for s in scores]
        assert score_values == sorted(score_values, reverse=True), "Leaderboard must be sorted desc"
        for s in scores:
            assert "_id" not in s
            assert "player_name" in s and "score" in s and "enemies_killed" in s and "survival_time" in s

    def test_leaderboard_limit(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/leaderboard?limit=3")
        assert r.status_code == 200
        assert len(r.json()) <= 3

    def test_submit_score_missing_field(self, api_client):
        # missing player_name -> 422 from FastAPI validation
        r = api_client.post(f"{BASE_URL}/api/scores", json={"score": 100})
        assert r.status_code == 422
