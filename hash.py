from werkzeug.security import generate_password_hash

password = "admin123"
hash_pw = generate_password_hash(password)  # por defecto usa pbkdf2:sha256
print(hash_pw)
