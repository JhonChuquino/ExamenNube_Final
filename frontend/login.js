    // Configuración de la API
    const AUTH_API = 'http://localhost:8000/api';


    // Elementos del DOM
    const loginForm = document.getElementById('loginForm');
    const usernameInput = document.getElementById('username');
    const passwordInput = document.getElementById('password');
    const messageBox = document.getElementById('messageBox');
    const btnLogin = document.querySelector('.btn-login');
    const isLoginPage = window.location.pathname.includes('login');


    // Verificar si ya hay sesión activa al cargar la página
    document.addEventListener('DOMContentLoaded', () => {
        if (!isLoginPage) return; // ⛔ evita bucle

        const token = localStorage.getItem('token');
        if (token) {
            verifyToken(token);
        }
    });


    // Manejar el envío del formulario de login
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const username = usernameInput.value.trim();
        const password = passwordInput.value.trim();
        
        // Validación básica
        if (!username || !password) {
            showMessage('Por favor complete todos los campos', 'error');
            return;
        }
        
        // Realizar login
        await performLogin(username, password);
    });

    // Función para realizar el login
    async function performLogin(username, password) {
        // Mostrar estado de carga
        setLoading(true);
        showMessage('Iniciando sesión...', 'loading');
        
        try {
            const response = await fetch(`${AUTH_API}/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    username: username,
                    password: password
                })
            });
            
            const data = await response.json();
            
            if (response.ok) {
                // Login exitoso
                saveUserData(data);
                showMessage('¡Login exitoso! Redirigiendo...', 'success');
                
                // Redirigir según el rol después de 1 segundo
                setTimeout(() => {
                    redirectByRole(data.role);
                }, 1000);
                
            } else {
                // Error en el login
                showMessage(data.message || 'Credenciales inválidas', 'error');
                setLoading(false);
            }
            
        } catch (error) {
            console.error('Error al conectar con el servidor:', error);
            showMessage('Error al conectar con el servidor. Por favor intente nuevamente.', 'error');
            setLoading(false);
        }
    }

    // Función para verificar si el token es válido
    async function verifyToken(token) {
        try {
            const response = await fetch(`${AUTH_API}/verify`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            if (!response.ok) {
                clearUserData();
                return;
            }

            const data = await response.json();

            // 🔒 solo redirigir si estás en login
            if (isLoginPage) {
                redirectByRole(data.role);
            }

        } catch (error) {
            console.error('Error al verificar token:', error);
            clearUserData();
        }
    }


    // Función para guardar datos del usuario en localStorage
    function saveUserData(data) {
        localStorage.setItem('token', data.token);
        localStorage.setItem('username', data.username);
        localStorage.setItem('role', data.role);
        localStorage.setItem('email', data.email);
    }

    // Función para limpiar datos del usuario
    function clearUserData() {
        localStorage.removeItem('token');
        localStorage.removeItem('username');
        localStorage.removeItem('role');
        localStorage.removeItem('email');
    }

    // Función para redirigir según el rol del usuario
    function redirectByRole(role) {
        const normalizedRole = role.toUpperCase();

        if (normalizedRole === 'ADMIN' || normalizedRole === 'CAJERO') {
            if (!window.location.pathname.includes('supermercado.html')) {
                window.location.href = 'supermercado.html';
            }
        } else {
            if (!window.location.pathname.includes('index.html')) {
                window.location.href = 'index.html';
            }
        }
    }


    // Función para mostrar mensajes
    function showMessage(message, type) {
        messageBox.textContent = message;
        messageBox.className = 'message-box ' + type;
        
        // Auto-ocultar mensajes de error después de 5 segundos
        if (type === 'error') {
            setTimeout(() => {
                hideMessage();
            }, 5000);
        }
    }

    // Función para ocultar mensajes
    function hideMessage() {
        messageBox.classList.add('hidden');
    }

    // Función para manejar el estado de carga del botón
    function setLoading(isLoading) {
        if (isLoading) {
            btnLogin.classList.add('loading');
            btnLogin.disabled = true;
            usernameInput.disabled = true;
            passwordInput.disabled = true;
        } else {
            btnLogin.classList.remove('loading');
            btnLogin.disabled = false;
            usernameInput.disabled = false;
            passwordInput.disabled = false;
        }
    }

    // Función para llenar automáticamente el formulario (para pruebas)
    function autoFill(username, password) {
        usernameInput.value = username;
        passwordInput.value = password;
    }

    // Agregar eventos de teclado para autocompletar rápido (opcional)
    document.addEventListener('keydown', (e) => {
        // Ctrl + 1: llenar con admin
        if (e.ctrlKey && e.key === '1') {
            e.preventDefault();
            autoFill('admin', 'admin123');
        }
        // Ctrl + 2: llenar con cajero
        if (e.ctrlKey && e.key === '2') {
            e.preventDefault();
            autoFill('cajero', 'cajero123');
        }
        // Ctrl + 3: llenar con cliente
        if (e.ctrlKey && e.key === '3') {
            e.preventDefault();
            autoFill('cliente', 'cliente123');
        }
    });

    // Limpiar mensaje cuando el usuario empieza a escribir
    usernameInput.addEventListener('input', hideMessage);
    passwordInput.addEventListener('input', hideMessage);