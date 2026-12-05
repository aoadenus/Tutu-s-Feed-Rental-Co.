import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import app as backend


class ApiKeyAuthenticationTests(unittest.TestCase):
    def setUp(self):
        self.original_env = backend.app.config["APP_ENV"]
        self.original_key = backend.app.config["FLASK_API_KEY"]
        backend.app.config.update(APP_ENV="production", FLASK_API_KEY="test-flask-api-key")
        self.client = backend.app.test_client()

    def tearDown(self):
        backend.app.config.update(
            APP_ENV=self.original_env,
            FLASK_API_KEY=self.original_key,
        )

    def test_health_is_accessible_without_api_key(self):
        response = self.client.get("/api/health")
        self.assertEqual(response.status_code, 200)

    def test_api_rejects_missing_or_incorrect_api_key(self):
        missing = self.client.get("/api/customers")
        incorrect = self.client.get(
            "/api/customers",
            headers={"X-API-Key": "incorrect-key"},
        )
        self.assertEqual(missing.status_code, 401)
        self.assertEqual(incorrect.status_code, 401)
        self.assertEqual(missing.json, {"error": "Unauthorized"})

    def test_api_accepts_configured_api_key(self):
        with patch.object(
            backend,
            "basic_list",
            side_effect=lambda resource: (backend.jsonify([]), 200),
        ):
            response = self.client.get(
                "/api/customers",
                headers={"X-API-Key": "test-flask-api-key"},
            )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json, [])

    def test_local_development_does_not_require_api_key(self):
        backend.app.config.update(APP_ENV="development", FLASK_API_KEY=None)
        with patch.object(
            backend,
            "basic_list",
            side_effect=lambda resource: (backend.jsonify([]), 200),
        ):
            response = self.client.get("/api/customers")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json, [])


if __name__ == "__main__":
    unittest.main()
