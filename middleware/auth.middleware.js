// auth.middleware.js

const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET;

/**
 * Middleware para verificar y decodificar el JWT presente en el header de autorización.
 * Si el token es válido, adjunta req.user = { id, rol } a la solicitud.
 */
function protect(req, res, next) {
    let token;

    // 1. Obtener el token del header (Bearer Token)
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        try {
            // El formato es: "Bearer <token>" -> split lo separa y tomamos el segundo elemento
            token = req.headers.authorization.split(' ')[1];

            // 2. Verificar el token
            const decoded = jwt.verify(token, JWT_SECRET);

            // 3. Adjuntar la información del usuario al objeto de solicitud
            // Esto permite acceder a req.user.id y req.user.rol en los controladores
            req.user = { 
                id: decoded.id, 
                rol: decoded.rol,
                nombre: decoded.nombre 
            };

            next();
        } catch (error) {
            console.error(error);
            return res.status(401).json({ message: 'Not authorized, token failed or expired.' });
        }
    }

    if (!token) {
        return res.status(401).json({ message: 'Not authorized, no token.' });
    }
}

/**
 * Middleware para restringir el acceso solo a usuarios con el rol de 'Administrador'.
 */
function adminGuard(req, res, next) {
    if (req.user && req.user.rol === 'Administrador') {
        next();
    } else {
        return res.status(403).json({ message: 'Access denied. Administrator privileges required.' });
    }
}

/**
 * Middleware para verificar JWT token
 */
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ message: 'Token no proporcionado' });
    }

    const token = authHeader.substring(7);

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'tu-secret-key');
        req.user = decoded; // Agregar datos del usuario al request
        next();
    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ message: 'Token expirado' });
        }
        return res.status(401).json({ message: 'Token inválido' });
    }
};

module.exports = {
    protect,
    adminGuard,
    authenticateToken
};
