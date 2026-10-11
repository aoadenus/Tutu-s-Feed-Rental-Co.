Name: Adetutu (Tutu) Adenusi  
Project Title: Equipment Rental Management System (Tutu’s Feed & Rental Co.)  


 ## Entry 1: Project Architecture & Database Schema (database/schema.sql)

1. What tool was used: ChatGPT  

2. What it was used for: Planning the Sprint 1 implementation steps and generating the MySQL database schema DDL for the five required tables. 

3. Prompts: 
   > can you give me a step by step plan on how to build the backend for my equipment rental app starting with setting up aws rds  
   > write the mysql create table code for customer category equipment rentaltransaction and returntransaction make sure foreign keys match auto increment ids

4. What you kept vs. what you changed: Kept and executed the five generated table definitions directly in MySQL Workbench connected to AWS RDS, then verified the created table structures.

 ## Entry 2: Agricultural Database Seed Data (database/seed.sql)

1. What tool was used: ChatGPT  

2. What it was used for: Generating SQL insert statements to populate initial seed data for testing API endpoints. 

3. Prompts: 
   > i need seed data for an agricultural feed and rental store generate sql insert queries for like 12 categories 20 customers and 24 inventory items 

4. What you kept vs. what you changed: Kept the generated INSERT INTO statements for customers, categories, and equipment, executing them in MySQL Workbench. 

## Entry 3: Postman Collection & Automated API Testing

1. What tool was used: ChatGPT  

2. What it was used for: Generating the Postman test collection including API test requests, payloads, and status-code assertions, as well as providing guidance on running the test suite. 

3. Prompts:  
how do i import my postman collection and run all the tests automatically against my local flask server to check the status codes`  

4. What you kept vs. what you changed: Kept the generated Postman collection without modifications. Configured the collection variable to point to the local Flask server and executed the Collection Runner across all requests.