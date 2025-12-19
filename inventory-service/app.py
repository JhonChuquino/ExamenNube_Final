from flask import Flask, jsonify, request
from pymongo import MongoClient
import os
from datetime import datetime
import jwt
from functools import wraps
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

# 🔐 JWT
SECRET_KEY = os.getenv("JWT_SECRET", "supersecretkey")

# 🔗 MongoDB
mongo_url = os.getenv("MONGO_URL", "mongodb://mongo:27017/supermarket_db")
client = MongoClient(mongo_url)
db = client.get_database()

products = db.products
stock = db.stock


# 🛡️ Middleware JWT
def token_required(roles=[]):
    def decorator(f):
        @wraps(f)
        def wrapper(*args, **kwargs):
            token = None
            if "Authorization" in request.headers:
                token = request.headers["Authorization"].split(" ")[1]

            if not token:
                return jsonify({"message": "Token missing"}), 401

            try:
                data = jwt.decode(token, SECRET_KEY, algorithms=["HS256"])
                if roles and data["role"] not in roles:
                    return jsonify({"message": "Unauthorized role"}), 403
            except Exception as e:
                return jsonify({"message": str(e)}), 401

            return f(*args, **kwargs)
        return wrapper
    return decorator


@app.route("/", methods=["GET"])
def home():
    return jsonify({"service": "Inventory Service - Supermercado 🛒"})


# 🧾 REGISTRAR PRODUCTO
@app.route("/products", methods=["POST"])
@token_required(roles=["ADMIN"])
def add_product():
    data = request.get_json()
    required = ("sku", "name", "category", "price", "unit")

    if not data or not all(k in data for k in required):
        return jsonify({"message": "Missing fields"}), 400

    if products.find_one({"sku": data["sku"]}):
        return jsonify({"message": "Product already exists"}), 400

    products.insert_one({
        "sku": data["sku"],
        "name": data["name"],
        "category": data["category"],
        "price": data["price"],
        "unit": data["unit"],
        "brand": data.get("brand", ""),
        "created_at": datetime.utcnow()
    })

    stock.insert_one({
        "sku": data["sku"],
        "quantity": 0,
        "min_stock": data.get("min_stock", 10),
        "updated_at": datetime.utcnow()
    })

    return jsonify({"message": "Product created"}), 201


# 📋 LISTAR PRODUCTOS
@app.route("/products", methods=["GET"])
@token_required(roles=["ADMIN", "CAJERO", "ALMACEN"])
def list_products():
    result = []
    for p in products.find({}, {"_id": 0}):
        s = stock.find_one({"sku": p["sku"]}, {"_id": 0})
        p["stock"] = s["quantity"] if s else 0
        result.append(p)

    return jsonify(result), 200


# 🔎 BUSCAR PRODUCTO POR SKU
@app.route("/products/<sku>", methods=["GET"])
@token_required(roles=["ADMIN", "CAJERO", "ALMACEN"])
def get_product(sku):
    product = products.find_one({"sku": sku}, {"_id": 0})
    if not product:
        return jsonify({"message": "Product not found"}), 404

    s = stock.find_one({"sku": sku}, {"_id": 0})
    product["stock"] = s["quantity"] if s else 0

    return jsonify(product), 200


# ➕ ACTUALIZAR STOCK (ENTRADA)
@app.route("/stock/in", methods=["POST"])
@token_required(roles=["ADMIN", "ALMACEN"])
def stock_in():
    data = request.get_json()
    if not data or not all(k in data for k in ("sku", "quantity")):
        return jsonify({"message": "Missing fields"}), 400

    stock.update_one(
        {"sku": data["sku"]},
        {
            "$inc": {"quantity": data["quantity"]},
            "$set": {"updated_at": datetime.utcnow()}
        }
    )

    return jsonify({"message": "Stock increased"}), 200


# ➖ ACTUALIZAR STOCK (VENTA)
@app.route("/stock/out", methods=["POST"])
@token_required(roles=["ADMIN", "CAJERO"])
def stock_out():
    data = request.get_json()
    if not data or not all(k in data for k in ("sku", "quantity")):
        return jsonify({"message": "Missing fields"}), 400

    item = stock.find_one({"sku": data["sku"]})
    if not item or item["quantity"] < data["quantity"]:
        return jsonify({"message": "Insufficient stock"}), 400

    stock.update_one(
        {"sku": data["sku"]},
        {
            "$inc": {"quantity": -data["quantity"]},
            "$set": {"updated_at": datetime.utcnow()}
        }
    )

    return jsonify({"message": "Stock reduced"}), 200


# ⚠️ PRODUCTOS CON BAJO STOCK
@app.route("/stock/low", methods=["GET"])
@token_required(roles=["ADMIN", "ALMACEN"])
def low_stock():
    result = []
    for s in stock.find({}, {"_id": 0}):
        if s["quantity"] <= s["min_stock"]:
            product = products.find_one({"sku": s["sku"]}, {"_id": 0})
            result.append({
                "sku": s["sku"],
                "name": product["name"],
                "quantity": s["quantity"],
                "min_stock": s["min_stock"]
            })

    return jsonify(result), 200


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
