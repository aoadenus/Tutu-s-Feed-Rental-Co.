# Tutu Feed Rental Co

This project is in its initial setup stage. It currently contains Python dependencies, a local virtual environment, and a MySQL schema for customer records. Flask and the MySQL connector are installed, but no application code or database connection configuration exists yet.

## Current files and folders

```text
Tutu-Feed-Rental-Co/
|-- .git/              Local Git repository metadata
|-- .venv/             Local Python virtual environment
|-- database/
|   |-- schema.sql     Selects feedrentaldb and creates the customer table
|   `-- seed.sql       Empty placeholder for seed data
|-- .gitignore         Empty project-level Git ignore file
|-- README.md          Project setup and current-state documentation
`-- requirements.txt   Python packages pinned to exact versions
```

### `database/schema.sql`

This script selects the existing `feedrentaldb` database and creates a single table named `customer`.

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INT UNSIGNED` | Primary key, auto-incrementing, not null. |
| `firstname` | `VARCHAR(50)` | Required (`NOT NULL`). |
| `lastname` | `VARCHAR(50)` | Required (`NOT NULL`). |
| `email` | `VARCHAR(100)` | Required (`NOT NULL`); no uniqueness constraint. |

The script does not create the database. It uses `CREATE TABLE` without `IF NOT EXISTS`, so running it again after the table exists produces an error. No other tables or relationships are defined yet.

### `database/seed.sql`

This file is currently empty. No sample customers or other seed records have been added.

### `requirements.txt`

This file lists nine packages with exact versions. All nine versions match the packages installed in the existing local virtual environment at the time of this review.

| Package | Pinned version | Purpose |
| --- | --- | --- |
| Flask | 3.1.3 | Framework for building the web application. |
| mysql-connector-python | 26.7.0 | Python driver for connecting to a MySQL server. It does not install or configure a database server. |
| python-dotenv | 1.2.4 | Loads values from a `.env` file into environment variables. No `.env` file currently exists. |
| Werkzeug | 3.1.9 | Web request, response, and WSGI utilities used by Flask. |
| Jinja2 | 3.1.6 | Template engine used by Flask to render HTML. |
| MarkupSafe | 3.0.4 | Escapes text for safe inclusion in HTML and XML. |
| itsdangerous | 2.2.0 | Signs data so applications can detect tampering. |
| click | 8.5.0 | Command-line toolkit used by Flask's CLI. |
| blinker | 1.9.0 | Provides signals for communication between application components. |

Having these packages installed does not mean their features have been implemented in this project.

### `.gitignore`

The root file is currently empty, so it defines no project-level exclusions. The existing `.venv` contains a separate, generated `.gitignore` that ignores its contents. Git was confirmed to ignore `.venv/pyvenv.cfg` through that rule.

Project-level rules for environment files, Python caches, and other generated files have not been added.

### `.venv/`

The existing virtual environment was created with **Python 3.13.7** and excludes system site packages. It contains the packages listed above and `pip` 25.2. These details describe the local environment; the project does not separately declare a supported Python version range.

### `.git/`

Git has been initialized. This directory holds Git's internal repository metadata and is not application source code.

## Environment setup on Windows

Run the commands below in PowerShell from the project folder.

If `.venv` already exists, use it directly. On a fresh copy, create it first with Python 3.13 installed:

```powershell
py -3.13 -m venv .venv
```

Install the pinned dependencies using the virtual environment's Python:

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

Check the Python version and installed dependency compatibility:

```powershell
.\.venv\Scripts\python.exe --version
.\.venv\Scripts\python.exe -m pip check
```

These commands use the virtual environment directly, so activation is optional. During the initial setup review, the version check returned Python 3.13.7 and `pip check` reported `No broken requirements found.` A fresh dependency installation has not been tested.

## Database setup

Use a running MySQL server and an account with permission to create the database and table. The Python connector in `requirements.txt` does not install the server or the MySQL command-line client.

If the MySQL client is available on your PATH, open it from the project folder in PowerShell. Replace `your_username` with your MySQL username:

```powershell
mysql -u your_username -p
```

Then run the following at the MySQL prompt for the initial setup:

```sql
CREATE DATABASE IF NOT EXISTS feedrentaldb;
SOURCE database/schema.sql;
SHOW COLUMNS FROM customer;
```

The `SOURCE` path is relative to the project folder where the client was opened. The schema selects `feedrentaldb` before creating the table. There is no seed data to load yet.

The SQL files have been reviewed, but the schema has not been executed against a MySQL server as part of this documentation update.

## Application status

The customer table schema is defined, and the seed file is ready for future data. There is no application entry point or runnable website yet. Flask routes, HTML templates, static assets, database connection code, environment configuration, and tests have not been added. Application startup commands can be documented once the application files exist.
