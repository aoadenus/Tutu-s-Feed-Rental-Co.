-- Tutu's Feed & Rental Co. — Sprint 1 sample data
-- AI-assisted sample data.
USE feedrentaldb;

START TRANSACTION;

-- 1. 20 Sample Customers.
INSERT INTO customer (firstname, lastname, email)
SELECT seed.firstname, seed.lastname, seed.email
FROM (
    SELECT 'Maria' firstname, 'Gonzalez' lastname, 'maria.gonzalez@example.com' email
    UNION ALL SELECT 'James', 'Whitfield', 'james.whitfield@example.com'
    UNION ALL SELECT 'Aisha', 'Okafor', 'aisha.okafor@example.com'
    UNION ALL SELECT 'Daniel', 'Nguyen', 'daniel.nguyen@example.com'
    UNION ALL SELECT 'Elijah', 'Johnson', 'elijah.johnson@example.com'
    UNION ALL SELECT 'Sofia', 'Ramirez', 'sofia.ramirez@example.com'
    UNION ALL SELECT 'Marcus', 'Williams', 'marcus.williams@example.com'
    UNION ALL SELECT 'Priya', 'Patel', 'priya.patel@example.com'
    UNION ALL SELECT 'David', 'Thompson', 'david.thompson@example.com'
    UNION ALL SELECT 'Jasmine', 'Brooks', 'jasmine.brooks@example.com'
    UNION ALL SELECT 'Carlos', 'Hernandez', 'carlos.hernandez@example.com'
    UNION ALL SELECT 'Grace', 'Kim', 'grace.kim@example.com'
    UNION ALL SELECT 'Anthony', 'Davis', 'anthony.davis@example.com'
    UNION ALL SELECT 'Fatima', 'Bello', 'fatima.bello@example.com'
    UNION ALL SELECT 'Robert', 'Miller', 'robert.miller@example.com'
    UNION ALL SELECT 'Emily', 'Carter', 'emily.carter@example.com'
    UNION ALL SELECT 'Samuel', 'Jackson', 'samuel.jackson@example.com'
    UNION ALL SELECT 'Natalie', 'Flores', 'natalie.flores@example.com'
    UNION ALL SELECT 'Benjamin', 'Cooper', 'benjamin.cooper@example.com'
    UNION ALL SELECT 'Olivia', 'Martinez', 'olivia.martinez@example.com'
) AS seed
WHERE NOT EXISTS (SELECT 1 FROM customer c WHERE c.email = seed.email);

-- 2. store categories. 
-- Names are used as lookup keys.
INSERT INTO category (categoryname, description)
SELECT s.categoryname, s.description
FROM (
    SELECT 'Tractors & Heavy Machinery' categoryname, 'Compact tractors, loaders, and larger powered equipment' description
    UNION ALL SELECT 'Tillage & Soil Preparation Equipment', 'Tillers, cultivators, and soil preparation machinery'
    UNION ALL SELECT 'Lawn & Grounds Maintenance', 'Mowers, aerators, trimmers, and log splitters'
    UNION ALL SELECT 'Landscaping & Earthmoving', 'Trenchers, augers, stump grinders, and earthmoving equipment'
    UNION ALL SELECT 'Irrigation & Water Management', 'Pumps, hoses, sprinklers, and irrigation supplies'
    UNION ALL SELECT 'Farm Tools & Hand Equipment', 'Wheelbarrows, shovels, rakes, and small tools'
    UNION ALL SELECT 'Livestock Feed', 'Feed for cattle, goats, horses, and poultry'
    UNION ALL SELECT 'Animal Housing & Fencing', 'Fence panels, feeders, troughs, and livestock housing'
    UNION ALL SELECT 'Fertilizers & Soil Amendments', 'Fertilizer, compost, soil additives, and lime'
    UNION ALL SELECT 'Seeds & Planting Materials', 'Vegetable seeds, cover crops, and pasture seeds'
    UNION ALL SELECT 'Gardening & Greenhouse Supplies', 'Seed trays, pots, planters, and greenhouse materials'
    UNION ALL SELECT 'Equipment Parts & Safety', 'Filters, lubricants, gloves, and safety equipment'
) AS s
WHERE NOT EXISTS (SELECT 1 FROM category c WHERE c.categoryname = s.categoryname);

-- 3. Inventory Records.
INSERT INTO equipment (equipmentname, categoryid, dailyrate, quantityavailable)
SELECT s.equipmentname, c.id, s.dailyrate, s.quantityavailable
FROM (
    SELECT 'Compact Tractor (25 HP)' equipmentname, 'Tractors & Heavy Machinery' categoryname, 185.00 dailyrate, 2 quantityavailable
    UNION ALL SELECT 'Utility Loader', 'Tractors & Heavy Machinery', 210.00, 1
    UNION ALL SELECT 'Rear-Tine Tiller', 'Tillage & Soil Preparation Equipment', 55.00, 4
    UNION ALL SELECT 'Cultivator', 'Tillage & Soil Preparation Equipment', 48.00, 3
    UNION ALL SELECT 'Core Lawn Aerator', 'Lawn & Grounds Maintenance', 65.00, 3
    UNION ALL SELECT 'Hydraulic Log Splitter', 'Lawn & Grounds Maintenance', 90.00, 1
    UNION ALL SELECT 'Post Hole Auger', 'Landscaping & Earthmoving', 45.00, 5
    UNION ALL SELECT 'Walk-Behind Trencher', 'Landscaping & Earthmoving', 120.00, 2
    UNION ALL SELECT 'Portable Water Pump', 'Irrigation & Water Management', 35.00, 3
    UNION ALL SELECT 'Garden Hose, 100 ft', 'Irrigation & Water Management', 39.99, 15
    UNION ALL SELECT 'Wheelbarrow', 'Farm Tools & Hand Equipment', 20.00, 6
    UNION ALL SELECT 'Steel Garden Rake', 'Farm Tools & Hand Equipment', 22.50, 18
    UNION ALL SELECT 'Layer Feed, 50 lb Bag', 'Livestock Feed', 18.99, 40
    UNION ALL SELECT 'Cattle Feed, 50 lb Bag', 'Livestock Feed', 22.99, 30
    UNION ALL SELECT 'Livestock Water Trough', 'Animal Housing & Fencing', 79.99, 7
    UNION ALL SELECT 'Portable Fence Panel', 'Animal Housing & Fencing', 115.00, 10
    UNION ALL SELECT 'Organic Compost, 1 cu ft', 'Fertilizers & Soil Amendments', 9.49, 25
    UNION ALL SELECT 'Balanced Fertilizer, 20 lb Bag', 'Fertilizers & Soil Amendments', 27.99, 18
    UNION ALL SELECT 'Winter Rye Cover Crop Seed', 'Seeds & Planting Materials', 24.99, 12
    UNION ALL SELECT 'Vegetable Seed Variety Pack', 'Seeds & Planting Materials', 12.99, 20
    UNION ALL SELECT 'Seed Starting Tray, 72 Cells', 'Gardening & Greenhouse Supplies', 8.99, 24
    UNION ALL SELECT 'Nursery Pot, 5 Gallon', 'Gardening & Greenhouse Supplies', 6.49, 36
    UNION ALL SELECT 'Work Gloves, Heavy Duty', 'Equipment Parts & Safety', 14.99, 28
    UNION ALL SELECT 'Small Engine Oil, 1 Quart', 'Equipment Parts & Safety', 11.99, 20
) AS s
JOIN category c ON c.categoryname = s.categoryname
WHERE NOT EXISTS (SELECT 1 FROM equipment e WHERE e.equipmentname = s.equipmentname);

COMMIT;

-- Verify Numbers.

SELECT COUNT(*) AS total_customers FROM customer;
SELECT COUNT(*) AS total_categories FROM category;
SELECT COUNT(*) AS total_items FROM equipment;
SELECT e.equipmentname, c.categoryname, e.dailyrate, e.quantityavailable
FROM equipment e JOIN category c ON c.id = e.categoryid
ORDER BY c.categoryname, e.equipmentname;
