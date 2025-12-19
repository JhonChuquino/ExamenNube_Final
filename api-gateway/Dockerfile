FROM python:3.11-slim

# Carpeta de trabajo dentro del contenedor
WORKDIR /app

# Copiar y instalar dependencias
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copiar todo el código
COPY . .

# Variables de entorno comunes
ENV MONGO_URL=mongodb://mongo:27017/supermarket_db
ENV API_KEY=nube
ENV JWT_SECRET=supersecretkey

# Puerto y comando para ejecutar el servicio
CMD ["python", "app.py"]
