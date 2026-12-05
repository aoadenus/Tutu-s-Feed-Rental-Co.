import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from backend import db


class DatabaseTLSConfigurationTests(unittest.TestCase):
    @patch("backend.db.mysql.connector.connect")
    def test_connection_verifies_rds_certificate_and_hostname(self, connect):
        settings = {
            "DB_HOST": "db.example.test",
            "DB_PORT": "3306",
            "DB_USER": "test-user",
            "DB_PASSWORD": "test-password",
            "DB_NAME": "test-database",
        }
        with patch.dict(os.environ, settings):
            db.get_db_connection()

        options = connect.call_args.kwargs
        self.assertEqual(
            options["ssl_ca"],
            str(Path(db.__file__).resolve().parent / "certs" / "global-bundle.pem"),
        )
        self.assertTrue(options["ssl_verify_cert"])
        self.assertTrue(options["ssl_verify_identity"])


if __name__ == "__main__":
    unittest.main()
