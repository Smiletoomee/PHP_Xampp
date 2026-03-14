##### Meekocie - PHP - Mysql - XAMPP - Logowanie - Tworzenie użytkowników - Przypisywanie Samochodów 

### How to run local EASYWAY : RUN  => 1!APACHE & 2!MYSQLI

## 1) Copy files to your XAMPP directory  C:/xampp/htdocs/meekocie -- README FOR CERTS INSIDE

## 2) APACHE PORT 444 <= !important => MYSQLI PORT 3306 <= !important => install ../https_certs/server 

## 3) Create database and tables:

   - Option A: import sql/schema.sql via  https://localhost:444/phpMyAdmin
      register new user in browser / change on admin role via ^^

   - Option B: run migration script:
       php src/migrate.php
     (this will create tables and seed admin account:
        email: admin@admin.com
        login: admin
        password: admin
     )

## 4)  https://localhost:444 <= open in browser

API endpoints (JSON): 
 - POST /api.php/login        { email, password }
 - POST /api.php/register     { login, email, password }
 - GET  /api.php/auth/me     (Authorization: Bearer <token>)
 - GET  /api.php/vehicles    (Authorization: Bearer <token>)
 - POST /api.php/vehicles    (Authorization: Bearer <token>) { registration, model }
 - GET  /api.php/admin/users (Authorization: Bearer <admin_token>)

Notes:
 - JWT implementation uses HS256 with SECRET_KEY from .env
 - Passwords hashed with password_hash()
 - This is a demo scaffold; do not expose SECRET_KEY in production.

## 5) Project for tests only !!! NEVER ADD .ENV FILE IN PUBLIC PROJECTS!!! .gitignore REMEMBER