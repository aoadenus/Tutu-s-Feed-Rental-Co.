import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import app as backend


class Cursor:
    def __init__(self, stock):
        self.stock = stock
        self.updated = False

    def execute(self, query, params):
        if query.startswith("UPDATE equipment"):
            self.updated = True

    def fetchone(self):
        return {"id": 1, "quantityavailable": self.stock}

    def close(self):
        pass


class Connection:
    def __init__(self, stock):
        self.test_cursor = Cursor(stock)
        self.committed = False
        self.rolled_back = False

    def start_transaction(self, isolation_level):
        pass

    def cursor(self, **kwargs):
        return self.test_cursor

    def commit(self):
        self.committed = True

    def rollback(self):
        self.rolled_back = True

    def close(self):
        pass


class EquipmentPreconditionTests(unittest.TestCase):
    def setUp(self):
        self.client = backend.app.test_client()
        self.payload = {
            "equipmentname": "Tiller",
            "categoryid": 1,
            "dailyrate": "10.00",
            "quantityavailable": 3,
        }

    def update(self, stock, expected=None):
        connection = Connection(stock)
        payload = dict(self.payload)
        if expected is not None:
            payload["expectedquantityavailable"] = expected
        with patch.object(backend, "get_db_connection", return_value=connection):
            response = self.client.put("/api/equipment/1", json=payload)
        return response, connection

    def test_stale_stock_rolls_back_without_update(self):
        response, connection = self.update(stock=2, expected=3)
        self.assertEqual(response.status_code, 409)
        self.assertFalse(connection.test_cursor.updated)
        self.assertTrue(connection.rolled_back)
        self.assertFalse(connection.committed)

    def test_matching_stock_including_zero_commits(self):
        response, connection = self.update(stock=0, expected=0)
        self.assertEqual(response.status_code, 200)
        self.assertTrue(connection.test_cursor.updated)
        self.assertTrue(connection.committed)

    def test_legacy_update_without_precondition_still_commits(self):
        response, connection = self.update(stock=2)
        self.assertEqual(response.status_code, 200)
        self.assertTrue(connection.test_cursor.updated)

    def test_invalid_expected_stock_is_rejected(self):
        response, connection = self.update(stock=2, expected=-1)
        self.assertEqual(response.status_code, 400)
        self.assertFalse(connection.test_cursor.updated)

    def test_rental_stock_write_failure_rolls_back_after_insert(self):
        class FailingCursor(Cursor):
            lastrowid = 1
            inserted = False

            def execute(self, query, params):
                if query.startswith("INSERT INTO rentaltransaction"):
                    self.inserted = True
                elif query.startswith("UPDATE equipment"):
                    raise backend.Error("Simulated stock write failure")

        connection = Connection(stock=5)
        connection.test_cursor = FailingCursor(stock=5)
        with patch.object(backend, "get_db_connection", return_value=connection):
            with self.assertLogs(backend.app.logger, level="ERROR"):
                response = self.client.post(
                    "/api/rentals",
                    json={"customerid": 1, "equipmentid": 1, "quantity": 3},
                )
        self.assertEqual(response.status_code, 500)
        self.assertTrue(connection.test_cursor.inserted)
        self.assertTrue(connection.rolled_back)
        self.assertFalse(connection.committed)


if __name__ == "__main__":
    unittest.main()
