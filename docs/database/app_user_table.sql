CREATE TABLE app_user (
    user_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    user_type ENUM('customer', 'host', 'admin') NOT NULL
);
