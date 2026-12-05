import os
from pathlib import Path

import mysql.connector
from dotenv import load_dotenv


PROJECT_ROOT = Path(__file__).resolve().parent.parent
RDS_CA_BUNDLE = Path(__file__).resolve().parent / "certs" / "global-bundle.pem"
load_dotenv(PROJECT_ROOT / ".env")


def get_db_connection():
    """Open a connection to the AWS RDS MySQL database."""

    return mysql.connector.connect(
        host=os.environ["DB_HOST"],
        port=int(os.getenv("DB_PORT", "3306")),
        user=os.environ["DB_USER"],
        password=os.environ["DB_PASSWORD"],
        database=os.environ["DB_NAME"],
        connection_timeout=10,
        ssl_ca=str(RDS_CA_BUNDLE),
        ssl_verify_cert=True,
        ssl_verify_identity=True,
    )

    return connection