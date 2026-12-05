from contextlib import contextmanager
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
import hmac
import os
import re

from flask import Flask, jsonify, request
from mysql.connector import Error, IntegrityError

from db import get_db_connection

app = Flask(__name__)
APP_ENV = os.getenv("APP_ENV", "development").strip().lower()
FLASK_API_KEY = os.getenv("FLASK_API_KEY")
if APP_ENV == "production" and not FLASK_API_KEY:
    raise RuntimeError("FLASK_API_KEY is required when APP_ENV=production")
app.config.update(APP_ENV=APP_ENV, FLASK_API_KEY=FLASK_API_KEY)


@app.before_request
def require_api_key():
    if app.config["APP_ENV"] != "production" or request.path == "/api/health":
        return None

    expected_key = app.config.get("FLASK_API_KEY")
    supplied_key = request.headers.get("X-API-Key", "")
    if expected_key and hmac.compare_digest(
        supplied_key.encode("utf-8"), expected_key.encode("utf-8")
    ):
        return None
    return jsonify({"error": "Unauthorized"}), 401

BASIC_TABLES = {
    "customers": {
        "table": "customer",
        "fields": ("firstname", "lastname", "email"),
        "order": "lastname, firstname, id",
    },
    "categories": {
        "table": "category",
        "fields": ("categoryname", "description"),
        "order": "categoryname, id",
    },
    "equipment": {
        "table": "equipment",
        "fields": ("equipmentname", "categoryid", "dailyrate", "quantityavailable"),
        "order": "equipmentname, id",
    },
}

TRANSACTION_TABLES = {"rentals": "rentaltransaction", "returns": "returntransaction"}
MAX_UNSIGNED_INT = 4_294_967_295
SINGULAR_NAMES = {"customers": "Customer", "categories": "Category", "equipment": "Equipment", "rentals": "Rental", "returns": "Return"}
MAX_DAILY_RATE = Decimal("99999999.99")


class APIProblem(Exception):
    """A request error with a predictable HTTP status and message."""

    def __init__(self, message, status=400):
        super().__init__(message)
        self.message = message
        self.status = status


@app.errorhandler(APIProblem)
def handle_api_problem(error):
    return jsonify({"error": error.message}), error.status


@app.errorhandler(IntegrityError)
def handle_integrity_problem(error):
    if error.errno in (1451, 1452):
        return jsonify({"error": "Operation conflicts with an existing database relationship"}), 400
    if error.errno == 1062:
        return jsonify({"error": "A record with that unique value already exists"}), 409
    app.logger.exception("Database integrity failure")
    return jsonify({"error": "Database constraint error"}), 400


@app.errorhandler(Error)
def handle_database_problem(error):
    app.logger.exception("Database operation failed")
    return jsonify({"error": "Database operation failed"}), 500


@app.errorhandler(500)
def handle_internal_problem(error):
    app.logger.exception("Unexpected API failure")
    return jsonify({"error": "Internal server error"}), 500


@contextmanager
def database_session(write=False):
    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        if write:
            connection.start_transaction(isolation_level="READ COMMITTED")
        cursor = connection.cursor(dictionary=True, buffered=True)
        yield cursor
        if write:
            connection.commit()
    except Exception:
        if write and connection is not None:
            connection.rollback()
        raise
    finally:
        if cursor is not None:
            cursor.close()
        if connection is not None:
            connection.close()


def json_ready(value):
    """Produce predictable JSON for MySQL DECIMAL and DATETIME values."""
    if isinstance(value, dict):
        return {key: json_ready(item) for key, item in value.items()}
    if isinstance(value, list):
        return [json_ready(item) for item in value]
    if isinstance(value, Decimal):
        return format(value, "f")  # precise money, e.g. "55.00"
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    return value


def require_json():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise APIProblem("Request body must be a JSON object")
    return data


def required_text(data, key, max_length):
    value = data.get(key)
    if not isinstance(value, str) or not value.strip():
        raise APIProblem(f"{key} is required and must be text")
    value = value.strip()
    if len(value) > max_length:
        raise APIProblem(f"{key} cannot exceed {max_length} characters")
    return value


def unsigned_integer(value, key, allow_zero=False):
    if isinstance(value, bool) or not (
        isinstance(value, int) or (isinstance(value, str) and re.fullmatch(r"[0-9]+", value.strip()))
    ):
        raise APIProblem(f"{key} must be a whole number")
    number = int(value)
    if number < (0 if allow_zero else 1) or number > MAX_UNSIGNED_INT:
        limit_text = "0 or greater" if allow_zero else "greater than 0"
        raise APIProblem(f"{key} must be {limit_text} and fit in an UNSIGNED INT")
    return number


def daily_rate(value):
    if isinstance(value, bool) or value is None or isinstance(value, (dict, list)):
        raise APIProblem("dailyrate must be a nonnegative monetary amount")
    try:
        amount = Decimal(str(value))
    except (InvalidOperation, ValueError):
        raise APIProblem("dailyrate must be a valid monetary amount")
    if not amount.is_finite() or not (Decimal("0") <= amount <= MAX_DAILY_RATE):
        raise APIProblem("dailyrate must be between 0 and 99999999.99")
    if amount != amount.quantize(Decimal("0.01")):
        raise APIProblem("dailyrate may have at most two decimal places")
    return str(amount.quantize(Decimal("0.01")))


def parse_basic_data(resource, data):
    if resource == "customers":
        email = required_text(data, "email", 100)
        if "@" not in email or " " in email:
            raise APIProblem("email must be a valid-looking email address")
        return {
            "firstname": required_text(data, "firstname", 50),
            "lastname": required_text(data, "lastname", 50),
            "email": email,
        }
    if resource == "categories":
        description = data.get("description")
        if description is not None:
            if not isinstance(description, str) or len(description.strip()) > 255:
                raise APIProblem("description must be text up to 255 characters or null")
            description = description.strip()
        return {"categoryname": required_text(data, "categoryname", 50), "description": description}
    if resource == "equipment":
        return {
            "equipmentname": required_text(data, "equipmentname", 100),
            "categoryid": unsigned_integer(data.get("categoryid"), "categoryid"),
            "dailyrate": daily_rate(data.get("dailyrate")),
            "quantityavailable": unsigned_integer(data.get("quantityavailable"), "quantityavailable", allow_zero=True),
        }
    raise APIProblem("Unknown resource", 404)


def ensure_exists(cursor, table, record_id, label=None):
    cursor.execute(f"SELECT id FROM {table} WHERE id = %s", (record_id,))
    if cursor.fetchone() is None:
        raise APIProblem(f"{label or table.title()} not found", 404)


def equipment_with_category(cursor, suffix="", params=()):
    sql = (
        "SELECT e.id, e.equipmentname, e.categoryid, c.categoryname, "
        "e.dailyrate, e.quantityavailable "
        "FROM equipment e JOIN category c ON c.id = e.categoryid "
    )
    cursor.execute(sql + suffix, params)


@app.get("/api/health")
def health():
    return jsonify({"status": "running", "application": "Tutu's Feed & Rental Co."}), 200



def basic_list(resource):
    config = BASIC_TABLES[resource]
    with database_session() as cursor:
        if resource == "equipment":
            equipment_with_category(cursor, "ORDER BY e.equipmentname, e.id")
        else:
            columns = ", ".join(("id", *config["fields"]))
            cursor.execute(f"SELECT {columns} FROM {config['table']} ORDER BY {config['order']}")
        return jsonify(json_ready(cursor.fetchall())), 200


def basic_get(resource, record_id):
    config = BASIC_TABLES[resource]
    with database_session() as cursor:
        if resource == "equipment":
            equipment_with_category(cursor, "WHERE e.id = %s", (record_id,))
        else:
            columns = ", ".join(("id", *config["fields"]))
            cursor.execute(f"SELECT {columns} FROM {config['table']} WHERE id = %s", (record_id,))
        record = cursor.fetchone()
        if record is None:
            raise APIProblem(f"{SINGULAR_NAMES[resource]} not found", 404)
        return jsonify(json_ready(record)), 200


def basic_create(resource):
    config = BASIC_TABLES[resource]
    values = parse_basic_data(resource, require_json())
    columns = config["fields"]
    placeholders = ", ".join(["%s"] * len(columns))
    sql = f"INSERT INTO {config['table']} ({', '.join(columns)}) VALUES ({placeholders})"
    with database_session(write=True) as cursor:
        if resource == "equipment":
            ensure_exists(cursor, "category", values["categoryid"], "Category")
        cursor.execute(sql, tuple(values[column] for column in columns))
        new_id = cursor.lastrowid
    return jsonify({"message": f"{SINGULAR_NAMES[resource]} created", "id": new_id}), 201


def basic_update(resource, record_id):
    config = BASIC_TABLES[resource]
    data = require_json()
    values = parse_basic_data(resource, data)
    expected_stock = None
    if resource == "equipment" and "expectedquantityavailable" in data:
        expected_stock = unsigned_integer(data["expectedquantityavailable"], "expectedquantityavailable", allow_zero=True)
    columns = config["fields"]
    assignments = ", ".join(f"{column} = %s" for column in columns)
    with database_session(write=True) as cursor:
        # A stock edit must use the same row lock as equipment checkouts/returns.
        if resource == "equipment":
            stock = lock_equipment(cursor, (record_id,))
            if expected_stock is not None and stock[record_id] != expected_stock:
                raise APIProblem("Equipment stock changed; reload before saving", 409)
            ensure_exists(cursor, "category", values["categoryid"], "Category")
        else:
            ensure_exists(cursor, config["table"], record_id)
        cursor.execute(
            f"UPDATE {config['table']} SET {assignments} WHERE id = %s",
            tuple(values[column] for column in columns) + (record_id,),
        )
    return jsonify({"message": f"{SINGULAR_NAMES[resource]} updated"}), 200


def basic_delete(resource, record_id):
    config = BASIC_TABLES[resource]
    with database_session(write=True) as cursor:
        if resource == "equipment":
            lock_equipment(cursor, (record_id,))
        else:
            ensure_exists(cursor, config["table"], record_id)
        cursor.execute(f"DELETE FROM {config['table']} WHERE id = %s", (record_id,))
    return jsonify({"message": f"{SINGULAR_NAMES[resource]} deleted"}), 200


@app.route("/api/customers", methods=["GET", "POST"])
def customers_collection():
    return basic_list("customers") if request.method == "GET" else basic_create("customers")


@app.route("/api/customers/<int:record_id>", methods=["GET", "PUT", "DELETE"])
def customer_record(record_id):
    if request.method == "GET":
        return basic_get("customers", record_id)
    if request.method == "PUT":
        return basic_update("customers", record_id)
    return basic_delete("customers", record_id)


@app.route("/api/categories", methods=["GET", "POST"])
def categories_collection():
    return basic_list("categories") if request.method == "GET" else basic_create("categories")


@app.route("/api/categories/<int:record_id>", methods=["GET", "PUT", "DELETE"])
def category_record(record_id):
    if request.method == "GET":
        return basic_get("categories", record_id)
    if request.method == "PUT":
        return basic_update("categories", record_id)
    return basic_delete("categories", record_id)


@app.route("/api/equipment", methods=["GET", "POST"])
def equipment_collection():
    return basic_list("equipment") if request.method == "GET" else basic_create("equipment")


@app.route("/api/equipment/<int:record_id>", methods=["GET", "PUT", "DELETE"])
def equipment_record(record_id):
    if request.method == "GET":
        return basic_get("equipment", record_id)
    if request.method == "PUT":
        return basic_update("equipment", record_id)
    return basic_delete("equipment", record_id)


def transaction_data():
    data = require_json()
    return {
        "customerid": unsigned_integer(data.get("customerid"), "customerid"),
        "equipmentid": unsigned_integer(data.get("equipmentid"), "equipmentid"),
        "quantity": unsigned_integer(data.get("quantity"), "quantity"),
    }


def lock_equipment(cursor, equipment_ids):
    """Lock affected stock rows in sorted order, avoiding overselling and deadlocks."""
    locked = {}
    for equipment_id in sorted(set(equipment_ids)):
        cursor.execute(
            "SELECT id, quantityavailable FROM equipment WHERE id = %s FOR UPDATE",
            (equipment_id,),
        )
        item = cursor.fetchone()
        if item is None:
            raise APIProblem(f"Equipment {equipment_id} not found", 404)
        locked[equipment_id] = int(item["quantityavailable"])
    return locked


def current_active(cursor, customer_id, equipment_id):
    """Rentals minus returns for this customer/item pair, never globally."""
    cursor.execute(
        "SELECT "
        "(SELECT COALESCE(SUM(quantity), 0) FROM rentaltransaction "
        " WHERE customerid = %s AND equipmentid = %s) "
        "- (SELECT COALESCE(SUM(quantity), 0) FROM returntransaction "
        "   WHERE customerid = %s AND equipmentid = %s) AS active",
        (customer_id, equipment_id, customer_id, equipment_id),
    )
    return int(cursor.fetchone()["active"])


def check_pair_changes(cursor, pair_deltas):
    """No customer may have more returns than rentals on any affected item."""
    for (customer_id, equipment_id), delta in pair_deltas.items():
        if current_active(cursor, customer_id, equipment_id) + delta < 0:
            raise APIProblem(
                f"Transaction would make returns exceed rentals for customer {customer_id}, "
                f"equipment {equipment_id}"
            )


def combine_delta(mapping, key, amount):
    mapping[key] = mapping.get(key, 0) + amount


def check_stock_changes(stock, deltas):
    for equipment_id, change in deltas.items():
        updated = stock[equipment_id] + change
        if updated < 0:
            raise APIProblem(
                f"Insufficient equipment stock: {equipment_id} has "
                f"{stock[equipment_id]} available; change requires {-change}"
            )
        if updated > MAX_UNSIGNED_INT:
            raise APIProblem("Resulting equipment quantity exceeds MySQL UNSIGNED INT capacity")


def write_stock_changes(cursor, original_stock, deltas):
    for equipment_id, delta in sorted(deltas.items()):
        if delta:
            cursor.execute(
                "UPDATE equipment SET quantityavailable = %s WHERE id = %s",
                (original_stock[equipment_id] + delta, equipment_id),
            )


def transaction_select(cursor, table, clause="", params=()):
    cursor.execute(
        "SELECT t.id, t.date, t.customerid, t.equipmentid, t.quantity, "
        "CONCAT(c.firstname, ' ', c.lastname) AS customername, e.equipmentname "
        f"FROM {table} t "
        "JOIN customer c ON c.id = t.customerid "
        "JOIN equipment e ON e.id = t.equipmentid " + clause,
        params,
    )


def transaction_list(resource):
    table = TRANSACTION_TABLES[resource]
    with database_session() as cursor:
        transaction_select(cursor, table, "ORDER BY t.date DESC, t.id DESC")
        return jsonify(json_ready(cursor.fetchall())), 200


def transaction_get(resource, transaction_id):
    table = TRANSACTION_TABLES[resource]
    with database_session() as cursor:
        transaction_select(cursor, table, "WHERE t.id = %s", (transaction_id,))
        row = cursor.fetchone()
        if row is None:
            raise APIProblem(f"{SINGULAR_NAMES[resource]} transaction not found", 404)
        return jsonify(json_ready(row)), 200


def transaction_create(resource):
    table = TRANSACTION_TABLES[resource]
    data = transaction_data()
    cid, eid, qty = data["customerid"], data["equipmentid"], data["quantity"]
    with database_session(write=True) as cursor:
        stock = lock_equipment(cursor, (eid,))  # first lock equipment for this item
        ensure_exists(cursor, "customer", cid, "Customer")
        if resource == "rentals":
            changes = {eid: -qty}
        else:
            if current_active(cursor, cid, eid) < qty:
                raise APIProblem("Cannot return more units than this customer currently has rented")
            changes = {eid: qty}
        check_stock_changes(stock, changes)
        cursor.execute(
            f"INSERT INTO {table} (customerid, equipmentid, quantity) VALUES (%s, %s, %s)",
            (cid, eid, qty),
        )
        new_id = cursor.lastrowid
        write_stock_changes(cursor, stock, changes)
    return jsonify({"message": f"{SINGULAR_NAMES[resource]} transaction created", "id": new_id}), 201


def peek_and_lock_transaction(cursor, table, transaction_id, new_equipment_id=None):
    """Find an existing transaction without reversing the standard equipment-first lock order.

    A first nonlocking read discovers the old equipment row; after locking the
    old/new stock rows, a locking read refreshes the transaction. If its item
    moved while we waited, return 409 so the user can retry safely.
    """
    cursor.execute(
        f"SELECT id, customerid, equipmentid, quantity FROM {table} WHERE id = %s",
        (transaction_id,),
    )
    observed = cursor.fetchone()
    if observed is None:
        raise APIProblem("Transaction not found", 404)
    equipment_ids = {observed["equipmentid"]}
    if new_equipment_id is not None:
        equipment_ids.add(new_equipment_id)
    stock = lock_equipment(cursor, equipment_ids)
    cursor.execute(
        f"SELECT id, customerid, equipmentid, quantity FROM {table} WHERE id = %s FOR UPDATE",
        (transaction_id,),
    )
    original = cursor.fetchone()
    if original is None:
        raise APIProblem("Transaction was removed concurrently; retry", 409)
    if original["equipmentid"] != observed["equipmentid"]:
        raise APIProblem("Transaction changed concurrently; retry", 409)
    return original, stock


def transaction_update(resource, transaction_id):
    table = TRANSACTION_TABLES[resource]
    updated = transaction_data()
    with database_session(write=True) as cursor:
        original, stock = peek_and_lock_transaction(
            cursor, table, transaction_id, updated["equipmentid"]
        )
        ensure_exists(cursor, "customer", updated["customerid"], "Customer")
        old_pair = (original["customerid"], original["equipmentid"])
        new_pair = (updated["customerid"], updated["equipmentid"])
        old_qty = int(original["quantity"])
        new_qty = updated["quantity"]


        stock_changes, pair_changes = {}, {}
        if resource == "rentals":
            combine_delta(stock_changes, original["equipmentid"], old_qty)
            combine_delta(stock_changes, updated["equipmentid"], -new_qty)
            combine_delta(pair_changes, old_pair, -old_qty)
            combine_delta(pair_changes, new_pair, new_qty)
        else:
            combine_delta(stock_changes, original["equipmentid"], -old_qty)
            combine_delta(stock_changes, updated["equipmentid"], new_qty)
            combine_delta(pair_changes, old_pair, old_qty)
            combine_delta(pair_changes, new_pair, -new_qty)
        check_pair_changes(cursor, pair_changes)
        check_stock_changes(stock, stock_changes)
        cursor.execute(
            f"UPDATE {table} SET customerid = %s, equipmentid = %s, quantity = %s WHERE id = %s",
            (updated["customerid"], updated["equipmentid"], new_qty, transaction_id),
        )
        write_stock_changes(cursor, stock, stock_changes)
    return jsonify({"message": f"{SINGULAR_NAMES[resource]} transaction updated"}), 200


def transaction_delete(resource, transaction_id):
    table = TRANSACTION_TABLES[resource]
    with database_session(write=True) as cursor:
        original, stock = peek_and_lock_transaction(cursor, table, transaction_id)
        qty = int(original["quantity"])
        eid = original["equipmentid"]
        if resource == "rentals":
            check_pair_changes(cursor, {(original["customerid"], eid): -qty})
            stock_changes = {eid: qty}
        else:
            stock_changes = {eid: -qty}
        check_stock_changes(stock, stock_changes)
        cursor.execute(f"DELETE FROM {table} WHERE id = %s", (transaction_id,))
        write_stock_changes(cursor, stock, stock_changes)
    return jsonify({"message": f"{SINGULAR_NAMES[resource]} transaction deleted"}), 200


@app.route("/api/rentals", methods=["GET", "POST"])
def rentals_collection():
    return transaction_list("rentals") if request.method == "GET" else transaction_create("rentals")


@app.route("/api/rentals/<int:transaction_id>", methods=["GET", "PUT", "DELETE"])
def rental_record(transaction_id):
    if request.method == "GET":
        return transaction_get("rentals", transaction_id)
    if request.method == "PUT":
        return transaction_update("rentals", transaction_id)
    return transaction_delete("rentals", transaction_id)


@app.route("/api/returns", methods=["GET", "POST"])
def returns_collection():
    return transaction_list("returns") if request.method == "GET" else transaction_create("returns")


@app.route("/api/returns/<int:transaction_id>", methods=["GET", "PUT", "DELETE"])
def return_record(transaction_id):
    if request.method == "GET":
        return transaction_get("returns", transaction_id)
    if request.method == "PUT":
        return transaction_update("returns", transaction_id)
    return transaction_delete("returns", transaction_id)


@app.get("/api/inventory")
def inventory():
    """Include out-of-stock items with quantityavailable=0 for visibility."""
    with database_session() as cursor:
        equipment_with_category(cursor, "ORDER BY c.categoryname, e.equipmentname")
        return jsonify(json_ready(cursor.fetchall())), 200


@app.get("/api/customers/<int:customer_id>/rentals")
def customer_rentals(customer_id):
    """Both historical rentals and currently outstanding quantities."""
    with database_session() as cursor:
        cursor.execute(
            "SELECT id, firstname, lastname, email FROM customer WHERE id = %s",
            (customer_id,),
        )
        customer = cursor.fetchone()
        if customer is None:
            raise APIProblem("Customer not found", 404)
        cursor.execute(
            "SELECT e.id AS equipmentid, e.equipmentname, "
            "r.total_rented, COALESCE(t.total_returned, 0) AS total_returned, "
            "r.total_rented - COALESCE(t.total_returned, 0) AS currently_rented "
            "FROM (SELECT equipmentid, SUM(quantity) AS total_rented "
            "      FROM rentaltransaction WHERE customerid = %s GROUP BY equipmentid) r "
            "JOIN equipment e ON e.id = r.equipmentid "
            "LEFT JOIN (SELECT equipmentid, SUM(quantity) AS total_returned "
            "           FROM returntransaction WHERE customerid = %s GROUP BY equipmentid) t "
            "ON t.equipmentid = r.equipmentid "
            "WHERE r.total_rented > COALESCE(t.total_returned, 0) "
            "ORDER BY e.equipmentname",
            (customer_id, customer_id),
        )
        active = cursor.fetchall()
        cursor.execute(
            "SELECT r.id, r.date, r.equipmentid, e.equipmentname, r.quantity "
            "FROM rentaltransaction r JOIN equipment e ON e.id = r.equipmentid "
            "WHERE r.customerid = %s ORDER BY r.date DESC, r.id DESC",
            (customer_id,),
        )
        history = cursor.fetchall()
    return jsonify(json_ready({
        "customer": customer,
        "active_rentals": active,
        "rental_history": history,
    })), 200


if __name__ == "__main__":
    # DEVELOPMENT ONLY. Do not expose Flask's debugger on a public host.
    app.run(host="127.0.0.1", port=5000, debug=True)
