# Tutu Feed Rental Co

This project is in its initial setup stage. It currently contains a Python dependency list, an empty root `.gitignore`, and a local virtual environment. The dependencies provide tools for a Flask web application and MySQL access, but no application code or database configuration exists yet.

## Current files and folders

```text
Tutu-Feed-Rental-Co/
|-- .git/              Local Git repository metadata
|-- .venv/             Local Python virtual environment
|-- .gitignore         Empty project-level Git ignore file
|-- README.md          Project setup and current-state documentation
`-- requirements.txt   Python packages pinned to exact versions
```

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

These commands use the virtual environment directly, so activation is optional. During this documentation review, the version check returned Python 3.13.7 and `pip check` reported `No broken requirements found.` A fresh dependency installation has not been tested.

## Application status

There is no application entry point or runnable website yet. The project currently has no Flask routes, HTML templates, static assets, database schema, database connection code, environment configuration, or tests. Application startup and database setup commands can be documented once those files exist.
