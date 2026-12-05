# AI Use Disclosure

**Course:** CIS 2368
**Project:** Tutu's Feed & Rental Co.
**Student:** Adetutu (Tutu) Adenusi

## 1. Database plan and schema

- **Tool used:** ChatGPT
- **What it was used for:** Planning the database work and drafting MySQL tables for customers, categories, equipment, rentals, and returns.
- **Prompt:** “can you help me plan a mysql database for my equipment rental app with customers, categories, equipment, rentals and returns? make sure the foreign keys match up”
- **What I kept or changed:** I used the generated SQL as a starting point, ran it in MySQL Workbench with my AWS RDS connection, and checked that the tables and relationships matched the app.

## 2. Sample database records

- **Tool used:** ChatGPT
- **What it was used for:** Creating sample SQL records for testing the database and API.
- **Prompt:** “can you make insert statements for about 12 catagories, 20 customers and 24 equipement items for a farm rental store? i need realistic data to test the api”
- **What I kept or changed:** I used the generated INSERT statements in MySQL Workbench and loaded the records for API and website testing.

## 3. Postman API checks

- **Tool used:** ChatGPT
- **What it was used for:** Creating a Postman collection and explaining how to run requests against the local Flask server.
- **Prompt:** “how do i import my postman collection and run all the tests against my local Flask server? i want to check the status codes and make sure the api works”
- **What I kept or changed:** I kept the collection, set its base URL to the local Flask server, and ran it with Postman Collection Runner. The run passed 35/35 requests and assertions.

## 4. Dashboard image

- **Tool used:** ChatGPT
- **What it was used for:** Making the farm photograph used on the dashboard.
- **Prompt:** “make a wide realistic agricultral farm team photo for my dashboard with a red tractor, crop field, farmhouse and fresh produce in warm golden hour light. no words or logos”
- **What I kept or changed:** I used the generated image as the dashboard photograph and added it to the existing dashboard design.

## 5. Express and EJS pages

- **Tool used:** GitHub Copilot
- **What it was used for:** Connecting the Express/EJS website to the existing Flask API and building resource pages, forms, and tests.
- **Prompt:** “help me make the Express pages call my Flask API for customers, categories, equipment, rentals and returns. keep the database in Flask, show validation errors, and dont show the record ids”
- **What I kept or changed:** I used the generated routes, views, and tests as a starting point. I kept the existing API, database schema, and inventory rules, reviewed the forms and error messages, and tested customer and category CRUD plus rental and return workflows in the browser.

## 6. Equipment images and return form

- **Tool used:** GitHub Copilot
- **What it was used for:** Adding optional equipment-image uploads and simplifying how rented equipment is selected for returns.
- **Prompt:** “add a optional image upload to add and edit equipment. check the file type and size, keep the old image if no new one is selected, and dont add a database column if we dont need one”
- **What I kept or changed:** I kept the existing equipment-name image mapping as a fallback and used equipment IDs for uploaded images without adding a database column. I reviewed the form changes and test coverage for image validation and preserving an existing image.


## Summary of My Work

I set up the local environment and connected the application to AWS RDS. I ran the schema and sample data in MySQL Workbench, then configured and ran the Postman collection against the Flask API. I tested customer and category CRUD and selected rental, return, and inventory workflows in the browser. I also reviewed the forms, error messages, and approved website design.
