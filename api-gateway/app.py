from flask import Flask, request, Response
import requests
import os
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

# 🔗 Servicios internos
AUTH_SERVICE = os.getenv("AUTH_SERVICE", "http://auth-service:5000")
INVENTORY_SERVICE = os.getenv("INVENTORY_SERVICE", "http://inventory-service:5000")
ORDERS_SERVICE = os.getenv("ORDERS_SERVICE", "http://orders-service:5000")

# 🔁 Proxy helper
def proxy_request(url):
    resp = requests.request(
        method=request.method,
        url=url,
        headers={k: v for k, v in request.headers if k.lower() != "host"},
        json=request.get_json(silent=True),
        params=request.args
    )
    return Response(resp.content, resp.status_code, resp.headers.items())


# 🔐 AUTH
@app.route("/api/login", methods=["POST"])
def login():
    return proxy_request(f"{AUTH_SERVICE}/login")

@app.route("/api/register", methods=["POST"])
def register():
    return proxy_request(f"{AUTH_SERVICE}/register")

@app.route("/api/verify", methods=["GET", "OPTIONS"])
def verify():
    return proxy_request(f"{AUTH_SERVICE}/verify")

# 📦 INVENTORY
@app.route("/api/products", methods=["GET", "POST"])
def products():
    return proxy_request(f"{INVENTORY_SERVICE}/products")

@app.route("/api/products/<sku>", methods=["GET"])
def product_by_sku(sku):
    return proxy_request(f"{INVENTORY_SERVICE}/products/{sku}")

@app.route("/api/stock/in", methods=["POST"])
def stock_in():
    return proxy_request(f"{INVENTORY_SERVICE}/stock/in")

@app.route("/api/stock/out", methods=["POST"])
def stock_out():
    return proxy_request(f"{INVENTORY_SERVICE}/stock/out")


# 🧾 ORDERS
@app.route("/api/orders", methods=["GET", "POST"])
def orders():
    return proxy_request(f"{ORDERS_SERVICE}/orders")


@app.route("/", methods=["GET"])
def home():
    return {"gateway": "API Gateway - Supermercado 🛒"}


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8000)
