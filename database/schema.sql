USE feedrentaldb;

CREATE TABLE customer (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    firstname VARCHAR(50) NOT NULL,
    lastname VARCHAR(50) NOT NULL,
    email VARCHAR(100) NOT NULL,
    PRIMARY KEY (id)
);
DESCRIBE customer;

CREATE TABLE category (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    categoryname VARCHAR(50) NOT NULL,
    description VARCHAR(255),
    PRIMARY KEY (id)
);
DESCRIBE category;

CREATE TABLE equipment (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    equipmentname VARCHAR(100) NOT NULL,
    categoryid INT UNSIGNED NOT NULL,
    dailyrate DECIMAL(10,2) NOT NULL,
    quantityavailable INT UNSIGNED NOT NULL DEFAULT 0,
    PRIMARY KEY (id),
    FOREIGN KEY (categoryid) REFERENCES category(id)
);
DESCRIBE equipment;

CREATE TABLE rentaltransaction (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    customerid INT UNSIGNED NOT NULL,
    equipmentid INT UNSIGNED NOT NULL,
    quantity INT UNSIGNED NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (customerid) REFERENCES customer(id),
    FOREIGN KEY (equipmentid) REFERENCES equipment(id)
);
DESCRIBE rentaltransaction;

CREATE TABLE returntransaction (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    customerid INT UNSIGNED NOT NULL,
    equipmentid INT UNSIGNED NOT NULL,
    quantity INT UNSIGNED NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY (customerid) REFERENCES customer(id),
    FOREIGN KEY (equipmentid) REFERENCES equipment(id)
);
DESCRIBE returntransaction;