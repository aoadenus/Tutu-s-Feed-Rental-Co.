from db import get_db_connection

connection = None

try:
    connection = get_db_connection()
    cursor = connection.cursor()

    cursor.execute("SELECT DATABASE()")
    database_name = cursor.fetchone()[0]

    cursor.execute("SELECT COUNT(*) FROM customer")
    customer_count = cursor.fetchone()[0]

    print("SUCCESS: Connected to AWS MySQL!")
    print("Database:", database_name)
    print("Customers found:", customer_count)

    cursor.close()

except Exception as error:
    print("Connection test failed:", error)

finally:
    if connection is not None and connection.is_connected():
        connection.close()