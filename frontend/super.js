// Configuración de APIs
const AUTH_API = '/api';
const INVENTORY_API = '/api';
const ORDERS_API = '/api/orders';


// Variables globales
let products = [];
let orders = [];
let categories = [];
let currentEditingProduct = null;

// Verificar autenticación al cargar
document.addEventListener('DOMContentLoaded', async () => {
    const token = localStorage.getItem('token');
    const role = localStorage.getItem('role');
    const username = localStorage.getItem('username');
    
    if (!token || (role !== 'ADMIN' && role !== 'CAJERO')) {
        alert('Acceso denegado. Debe ser administrador o cajero.');
        window.location.href = 'index.html';
        return;
    }
    
    // Mostrar nombre de usuario
    document.getElementById('userName').textContent = username || 'Usuario';
    
    // Cargar datos iniciales
    await loadDashboard();
});

// ==================== NAVEGACIÓN ====================
function showSection(section) {
    // Ocultar todas las secciones
    document.querySelectorAll('.content-section').forEach(s => {
        s.classList.remove('active');
    });
    
    // Desactivar todos los menús
    document.querySelectorAll('.menu-item').forEach(item => {
        item.classList.remove('active');
    });
    
    // Activar la sección seleccionada
    document.getElementById(`${section}Section`).classList.add('active');
    
    // Activar el menú correspondiente
    event.currentTarget.classList.add('active');
    
    // Cargar datos según la sección
    switch(section) {
        case 'dashboard':
            loadDashboard();
            break;
        case 'inventario':
            loadInventory();
            break;
        case 'ordenes':
            loadOrders();
            break;
        case 'categorias':
            loadCategories();
            break;
        case 'reportes':
            loadReports();
            break;
    }
}

// ==================== DASHBOARD ====================
async function loadDashboard() {
    await loadStats();
    await loadProducts();
    await loadOrders();
    await displayRecentActivity();
}

async function loadStats() {
    const token = localStorage.getItem('token');
    
    try {
        // Obtener estadísticas de órdenes
        const ordersResponse = await fetch(`${ORDERS_API}/stats`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (ordersResponse.ok) {
            const stats = await ordersResponse.json();
            document.getElementById('totalRevenue').textContent = `$${stats.total_revenue.toFixed(2)}`;
            document.getElementById('totalOrders').textContent = stats.total_orders;
            document.getElementById('pendingOrders').textContent = stats.pending_orders;
            document.getElementById('completedOrders').textContent = stats.completed_orders;
        }
        
        // Obtener productos
        const productsResponse = await fetch(`${INVENTORY_API}/products`);
        if (productsResponse.ok) {
            const products = await productsResponse.json();
            document.getElementById('totalProducts').textContent = products.length;
            
            // Calcular stock bajo (menos de 50 unidades)
            const lowStock = products.filter(p => p.stock < 50).length;
            document.getElementById('lowStock').textContent = lowStock;
        }
        
    } catch (error) {
        console.error('Error al cargar estadísticas:', error);
    }
}

function displayRecentActivity() {
    const activityList = document.getElementById('activityList');
    activityList.innerHTML = '';
    
    // Combinar órdenes y productos para actividad
    const recentOrders = orders.slice(0, 5);
    
    if (recentOrders.length === 0) {
        activityList.innerHTML = '<p style="color: #6b7280; text-align: center;">No hay actividad reciente</p>';
        return;
    }
    
    recentOrders.forEach(order => {
        const activityItem = document.createElement('div');
        activityItem.className = 'activity-item';
        
        const fecha = new Date(order.fecha).toLocaleString('es-ES');
        const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
        
        activityItem.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center;">
                <div>
                    <strong>Orden ${order.id}</strong>
                    <p style="color: #6b7280; font-size: 0.9rem; margin-top: 0.3rem;">
                        ${order.usuario} • ${itemCount} productos • ${fecha}
                    </p>
                </div>
                <div>
                    <span class="order-status status-${order.estado}">${order.estado}</span>
                </div>
            </div>
        `;
        
        activityList.appendChild(activityItem);
    });
}

// ==================== INVENTARIO ====================
async function loadInventory() {
    const token = localStorage.getItem('token');
    
    try {
        const response = await fetch(`${INVENTORY_API}/products`);
        products = await response.json();
        
        // Cargar categorías para el filtro
        await loadCategoriesForFilter();
        
        displayInventory(products);
    } catch (error) {
        console.error('Error al cargar inventario:', error);
        alert('Error al cargar el inventario');
    }
}

async function loadCategoriesForFilter() {
    try {
        const response = await fetch(`${INVENTORY_API}/categories`);
        categories = await response.json();
        
        const filterSelect = document.getElementById('categoryFilterInventory');
        filterSelect.innerHTML = '<option value="">Todas las categorías</option>';
        
        categories.forEach(cat => {
            filterSelect.innerHTML += `<option value="${cat}">${cat}</option>`;
        });
    } catch (error) {
        console.error('Error al cargar categorías:', error);
    }
}

function displayInventory(productList) {
    const tbody = document.getElementById('inventoryTableBody');
    tbody.innerHTML = '';
    
    if (productList.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; padding: 2rem; color: #6b7280;">No hay productos en el inventario</td></tr>';
        return;
    }
    
    productList.forEach(product => {
        const row = tbody.insertRow();
        
        let stockBadge = '';
        if (product.stock < 50) {
            stockBadge = '<span class="stock-badge stock-low">Bajo</span>';
        } else if (product.stock >= 50 && product.stock <= 150) {
            stockBadge = '<span class="stock-badge stock-medium">Medio</span>';
        } else {
            stockBadge = '<span class="stock-badge stock-high">Alto</span>';
        }
        
        row.innerHTML = `
            <td>${product.id}</td>
            <td><strong>${product.nombre}</strong><br><small style="color: #6b7280;">${product.descripcion || 'Sin descripción'}</small></td>
            <td>${product.categoria}</td>
            <td><strong style="color: #10b981;">$${product.precio.toFixed(2)}</strong></td>
            <td>${product.stock}</td>
            <td>${stockBadge}</td>
            <td>
                <button class="btn btn-success btn-small" onclick="editProduct('${product.id}')">✏️ Editar</button>
                <button class="btn btn-danger btn-small" onclick="deleteProduct('${product.id}')">🗑️ Eliminar</button>
            </td>
        `;
    });
}

function filterInventory() {
    const searchTerm = document.getElementById('searchProducts').value.toLowerCase();
    const categoryFilter = document.getElementById('categoryFilterInventory').value;
    const stockFilter = document.getElementById('stockFilter').value;
    
    let filtered = products;
    
    // Filtrar por búsqueda
    if (searchTerm) {
        filtered = filtered.filter(p => 
            p.nombre.toLowerCase().includes(searchTerm) ||
            p.id.toLowerCase().includes(searchTerm) ||
            p.descripcion.toLowerCase().includes(searchTerm)
        );
    }
    
    // Filtrar por categoría
    if (categoryFilter) {
        filtered = filtered.filter(p => p.categoria === categoryFilter);
    }
    
    // Filtrar por stock
    if (stockFilter === 'low') {
        filtered = filtered.filter(p => p.stock < 50);
    } else if (stockFilter === 'medium') {
        filtered = filtered.filter(p => p.stock >= 50 && p.stock <= 150);
    } else if (stockFilter === 'high') {
        filtered = filtered.filter(p => p.stock > 150);
    }
    
    displayInventory(filtered);
}

// ==================== MODAL PRODUCTO ====================
function openAddProductModal() {
    document.getElementById('modalTitle').textContent = 'Agregar Producto';
    document.getElementById('productId').disabled = false;
    document.getElementById('productForm').reset();
    currentEditingProduct = null;
    
    // Llenar categorías
    loadCategoriesForModal();
    
    document.getElementById('productModal').classList.add('active');
}

async function loadCategoriesForModal() {
    const select = document.getElementById('productCategory');
    select.innerHTML = '<option value="">Seleccione una categoría</option>';
    
    categories.forEach(cat => {
        select.innerHTML += `<option value="${cat}">${cat}</option>`;
    });
    
    select.innerHTML += '<option value="nueva">➕ Nueva categoría...</option>';
}

function closeProductModal() {
    document.getElementById('productModal').classList.remove('active');
    currentEditingProduct = null;
}

function editProduct(productId) {
    const product = products.find(p => p.id === productId);
    if (!product) return;
    
    currentEditingProduct = productId;
    document.getElementById('modalTitle').textContent = 'Editar Producto';
    
    // Llenar el formulario
    document.getElementById('productId').value = product.id;
    document.getElementById('productId').disabled = true;
    document.getElementById('productName').value = product.nombre;
    document.getElementById('productPrice').value = product.precio;
    document.getElementById('productStock').value = product.stock;
    document.getElementById('productDescription').value = product.descripcion || '';
    
    loadCategoriesForModal();
    setTimeout(() => {
        document.getElementById('productCategory').value = product.categoria;
    }, 100);
    
    document.getElementById('productModal').classList.add('active');
}

document.getElementById('productForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const token = localStorage.getItem('token');
    const productData = {
        id: document.getElementById('productId').value,
        nombre: document.getElementById('productName').value,
        categoria: document.getElementById('productCategory').value,
        precio: parseFloat(document.getElementById('productPrice').value),
        stock: parseInt(document.getElementById('productStock').value),
        descripcion: document.getElementById('productDescription').value
    };
    
    // Verificar si se seleccionó "nueva categoría"
    if (productData.categoria === 'nueva') {
        alert('Por favor, primero cree la categoría en la sección de Categorías');
        return;
    }
    
    try {
        let response;
        
        if (currentEditingProduct) {
            // Actualizar producto
            response = await fetch(`${INVENTORY_API}/products/${currentEditingProduct}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(productData)
            });
        } else {
            // Crear producto
            response = await fetch(`${INVENTORY_API}/products`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(productData)
            });
        }
        
        if (response.ok) {
            alert(currentEditingProduct ? 'Producto actualizado' : 'Producto agregado');
            closeProductModal();
            loadInventory();
            loadDashboard();
        } else {
            const data = await response.json();
            alert(data.message || 'Error al guardar producto');
        }
    } catch (error) {
        console.error('Error:', error);
        alert('Error al guardar producto');
    }
});

async function deleteProduct(productId) {
    if (!confirm('¿Está seguro de eliminar este producto?')) return;
    
    const token = localStorage.getItem('token');
    
    try {
        const response = await fetch(`${INVENTORY_API}/products/${productId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (response.ok) {
            alert('Producto eliminado');
            loadInventory();
            loadDashboard();
        } else {
            alert('Error al eliminar producto');
        }
    } catch (error) {
        console.error('Error:', error);
        alert('Error al eliminar producto');
    }
}

// ==================== ÓRDENES ====================
async function loadOrders() {
    const token = localStorage.getItem('token');
    
    try {
        const response = await fetch(`${ORDERS_API}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        orders = await response.json();
        displayOrders(orders);
    } catch (error) {
        console.error('Error al cargar órdenes:', error);
        alert('Error al cargar órdenes');
    }
}

function displayOrders(orderList) {
    const grid = document.getElementById('ordersGrid');
    grid.innerHTML = '';
    
    if (orderList.length === 0) {
        grid.innerHTML = '<p style="text-align: center; color: #6b7280; padding: 2rem;">No hay órdenes</p>';
        return;
    }
    
    orderList.forEach(order => {
        const card = document.createElement('div');
        card.className = 'order-card';
        
        const fecha = new Date(order.fecha).toLocaleString('es-ES');
        const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
        
        let itemsHTML = '';
        order.items.forEach(item => {
            itemsHTML += `
                <div class="order-item">
                    <span>${item.nombre} x${item.quantity}</span>
                    <span><strong>$${item.subtotal.toFixed(2)}</strong></span>
                </div>
            `;
        });
        
        card.innerHTML = `
            <div class="order-header">
                <div>
                    <div class="order-id">${order.id}</div>
                    <p style="color: #6b7280; margin-top: 0.3rem;">${order.usuario} • ${fecha}</p>
                </div>
                <span class="order-status status-${order.estado}">${order.estado.toUpperCase()}</span>
            </div>
            <div class="order-items">
                <strong style="display: block; margin-bottom: 0.5rem;">Productos (${itemCount}):</strong>
                ${itemsHTML}
            </div>
            <div class="order-footer">
                <div>
                    <p><strong>Método de pago:</strong> ${order.metodo_pago}</p>
                </div>
                <div class="order-total">$${order.total.toFixed(2)}</div>
            </div>
            <div style="margin-top: 1rem; display: flex; gap: 0.5rem; justify-content: flex-end;">
                ${order.estado === 'pendiente' ? 
                    `<button class="btn btn-success btn-small" onclick="updateOrderStatus('${order.id}', 'procesando')">⚡ Procesar</button>` : ''}
                ${order.estado === 'procesando' ? 
                    `<button class="btn btn-success btn-small" onclick="updateOrderStatus('${order.id}', 'completada')">✅ Completar</button>` : ''}
                ${order.estado === 'pendiente' ? 
                    `<button class="btn btn-danger btn-small" onclick="updateOrderStatus('${order.id}', 'cancelada')">❌ Cancelar</button>` : ''}
            </div>
        `;
        
        grid.appendChild(card);
    });
}

function filterOrders() {
    const statusFilter = document.getElementById('statusFilterOrders').value;
    
    let filtered = orders;
    
    if (statusFilter) {
        filtered = orders.filter(o => o.estado === statusFilter);
    }
    
    displayOrders(filtered);
}

async function updateOrderStatus(orderId, newStatus) {
    const token = localStorage.getItem('token');
    
    try {
        const response = await fetch(`${ORDERS_API}/${orderId}/status`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ estado: newStatus })
        });
        
        if (response.ok) {
            alert('Estado actualizado');
            loadOrders();
            loadDashboard();
        } else {
            alert('Error al actualizar estado');
        }
    } catch (error) {
        console.error('Error:', error);
        alert('Error al actualizar estado');
    }
}

// ==================== CATEGORÍAS ====================
async function loadCategories() {
    try {
        const response = await fetch(`${INVENTORY_API}/categories`);
        categories = await response.json();
        
        displayCategories();
    } catch (error) {
        console.error('Error al cargar categorías:', error);
    }
}

function displayCategories() {
    const grid = document.getElementById('categoriesGrid');
    grid.innerHTML = '';
    
    if (categories.length === 0) {
        grid.innerHTML = '<p style="text-align: center; color: #6b7280;">No hay categorías</p>';
        return;
    }
    
    // Contar productos por categoría
    const categoryCounts = {};
    products.forEach(p => {
        categoryCounts[p.categoria] = (categoryCounts[p.categoria] || 0) + 1;
    });
    
    categories.forEach(cat => {
        const card = document.createElement('div');
        card.className = 'category-card';
        
        card.innerHTML = `
            <div class="category-icon">🏷️</div>
            <div class="category-name">${cat}</div>
            <div class="category-count">${categoryCounts[cat] || 0} productos</div>
        `;
        
        grid.appendChild(card);
    });
}

function openAddCategoryModal() {
    document.getElementById('categoryModal').classList.add('active');
}

function closeCategoryModal() {
    document.getElementById('categoryModal').classList.remove('active');
    document.getElementById('categoryForm').reset();
}

document.getElementById('categoryForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const categoryName = document.getElementById('categoryName').value;
    
    if (categories.includes(categoryName)) {
        alert('Esta categoría ya existe');
        return;
    }
    
    categories.push(categoryName);
    alert('Categoría agregada (simulado)');
    closeCategoryModal();
    displayCategories();
});

// ==================== REPORTES ====================
async function loadReports() {
    displaySalesByCategory();
    displayTopProducts();
    displayStockAlerts();
    displayFinancialSummary();
}

function displaySalesByCategory() {
    const container = document.getElementById('salesByCategory');
    
    // Agrupar ventas por categoría
    const salesByCategory = {};
    
    orders.forEach(order => {
        if (order.estado === 'completada') {
            order.items.forEach(item => {
                const product = products.find(p => p.id === item.product_id);
                if (product) {
                    const cat = product.categoria;
                    salesByCategory[cat] = (salesByCategory[cat] || 0) + item.subtotal;
                }
            });
        }
    });
    
    container.innerHTML = '';
    Object.entries(salesByCategory)
        .sort((a, b) => b[1] - a[1])
        .forEach(([cat, total]) => {
            container.innerHTML += `
                <div class="report-item">
                    <span><strong>${cat}</strong></span>
                    <span style="color: #10b981; font-weight: 600;">$${total.toFixed(2)}</span>
                </div>
            `;
        });
    
    if (Object.keys(salesByCategory).length === 0) {
        container.innerHTML = '<p style="color: #6b7280; text-align: center;">No hay datos</p>';
    }
}

function displayTopProducts() {
    const container = document.getElementById('topProducts');
    
    // Contar productos vendidos
    const productSales = {};
    
    orders.forEach(order => {
        if (order.estado === 'completada') {
            order.items.forEach(item => {
                productSales[item.product_id] = (productSales[item.product_id] || 0) + item.quantity;
            });
        }
    });
    
    container.innerHTML = '';
    Object.entries(productSales)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .forEach(([productId, quantity]) => {
            const product = products.find(p => p.id === productId);
            if (product) {
                container.innerHTML += `
                    <div class="report-item">
                        <span><strong>${product.nombre}</strong></span>
                        <span style="color: #667eea; font-weight: 600;">${quantity} unidades</span>
                    </div>
                `;
            }
        });
    
    if (Object.keys(productSales).length === 0) {
        container.innerHTML = '<p style="color: #6b7280; text-align: center;">No hay datos</p>';
    }
}

function displayStockAlerts() {
    const container = document.getElementById('stockAlerts');
    const lowStockProducts = products.filter(p => p.stock < 50);
    
    container.innerHTML = '';
    
    if (lowStockProducts.length === 0) {
        container.innerHTML = '<p style="color: #10b981; text-align: center;">✅ Todos los productos tienen stock adecuado</p>';
        return;
    }
    
    lowStockProducts.forEach(product => {
        container.innerHTML += `
            <div class="report-item">
                <span><strong>${product.nombre}</strong></span>
                <span style="color: #ef4444; font-weight: 600;">${product.stock} unidades</span>
            </div>
        `;
    });
}

function displayFinancialSummary() {
    const container = document.getElementById('financialSummary');
    
    const completedOrders = orders.filter(o => o.estado === 'completada');
    const totalRevenue = completedOrders.reduce((sum, o) => sum + o.total, 0);
    const averageOrder = completedOrders.length > 0 ? totalRevenue / completedOrders.length : 0;
    
    container.innerHTML = `
        <div class="report-item">
            <span>Ingresos totales</span>
            <span style="color: #10b981; font-weight: 700; font-size: 1.2rem;">$${totalRevenue.toFixed(2)}</span>
        </div>
        <div class="report-item">
            <span>Órdenes completadas</span>
            <span style="font-weight: 600;">${completedOrders.length}</span>
        </div>
        <div class="report-item">
            <span>Promedio por orden</span>
            <span style="color: #667eea; font-weight: 600;">$${averageOrder.toFixed(2)}</span>
        </div>
        <div class="report-item">
            <span>Total productos</span>
            <span style="font-weight: 600;">${products.length}</span>
        </div>
    `;
}



// ==================== CERRAR SESIÓN ====================
function logout() {
    if (confirm('¿Está seguro que desea cerrar sesión?')) {
        localStorage.clear();
        window.location.href = 'index.html';
    }
}