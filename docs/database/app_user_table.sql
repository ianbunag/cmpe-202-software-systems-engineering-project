CREATE TABLE app_user (
    user_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    -- Firebase Authentication owns email/password authentication.
    -- This UID maps the authenticated Firebase user to the app's database user.
    firebase_uid VARCHAR(128) NOT NULL UNIQUE,

    name VARCHAR(150) NOT NULL,
    user_type ENUM('customer', 'host', 'admin') NOT NULL
);
