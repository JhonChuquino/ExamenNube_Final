from flask import Flask, jsonify, request
from pymongo import MongoClient
import os
import jwt
import requests
from datetime import datetime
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
orders = db.orders

# 🔗 Inventory Service
INVENTORY_URL = os.getenv(
    "INVENTORY_URL",
    "http://inventory-service:5000"
)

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
                request.user = data
            except Exception as e:
                return jsonify({"message": str(e)}), 401

            return f(*args, **kwargs)
        return wrapper
    return decorator


@app.route("/", methods=["GET"])
def home():
    return jsonify({"service": "Orders Service - Supermercado 🧾"})


# 🧾 CREAR ORDEN (VENTA)
@app.route("/orders", methods=["POST"])
@token_required(roles=["ADMIN", "CAJERO"])
def create_order():
    data = request.get_json()

    if not data or "items" not in data:
        return jsonify({"message": "Items required"}), 400

    token = request.headers.get("Authorization")
    headers = {"Authorization": token}

    items_response = []
    total = 0

    # 🔄 Procesar cada producto
    for item in data["items"]:
        sku = item["sku"]
        quantity = item["quantity"]

        # 🔎 Obtener producto
        product_resp = requests.get(
            f"{INVENTORY_URL}/products/{sku}",
            headers=headers
        )

        if product_resp.status_code != 200:
            return jsonify({"message": f"Product {sku} not found"}), 404

        product = product_resp.json()
        unit_price = product["price"]

        # ➖ Descontar stock
        stock_resp = requests.post(
            f"{INVENTORY_URL}/stock/out",
            json={"sku": sku, "quantity": quantity},
            headers=headers
        )

        if stock_resp.status_code != 200:
            return jsonify({"message": f"Insufficient stock for {sku}"}), 400

        subtotal = unit_price * quantity
        total += subtotal

        items_response.append({
            "sku": sku,
            "name": product["name"],
            "quantity": quantity,
            "unit_price": unit_price,
            "subtotal": subtotal
        })

    order = {
        "order_number": f"ORD-{int(datetime.utcnow().timestamp())}",
        "items": items_response,
        "total": total,
        "created_at": datetime.utcnow(),
        "cashier": request.user["username"],
        "status": "COMPLETADA"
    }

    orders.insert_one(order)

    order["_id"] = None
    return jsonify(order), 201


# 📋 LISTAR ÓRDENES
@app.route("/orders", methods=["GET"])
@token_required(roles=["ADMIN", "CAJERO"])
def list_orders():
    result = []
    for o in orders.find({}, {"_id": 0}):
        o["created_at"] = o["created_at"].isoformat()
        result.append(o)

    return jsonify(result), 200


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
