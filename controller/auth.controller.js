// auth.controller.js

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { sql } = require('../db'); // Importamos 'sql' para acceder a tipos de datos y errores

const JWT_SECRET = process.env.JWT_SECRET; // Clave secreta para firmar tokens

/**
 * Registra un nuevo usuario en la base de datos (SQL Server).
 * Este endpoint es solo para el setup inicial o para que un administrador cree usuarios.
 * Por defecto, el RolID=2 (Comun).
 * @param {object} req - Objeto de solicitud de Express.
 * @param {object} res - Objeto de respuesta de Express.
 * @param {sql.ConnectionPool} dbPool - Pool de conexión a la DB.
 */
async function registerUser(req, res, dbPool) {
    const { nombre, email, password, rolId = 2 } = req.body; // Rol por defecto: Comun (ID=2)

    if (!nombre || !email || !password) {
        return res.status(400).json({ message: 'Missing required fields: name, email, and password.' });
    }

    try {
        // 1. Hashear la contraseña
        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(password, salt);

        // 2. Ejecutar la inserción en SQL Server
        const request = dbPool.request();
        const result = await request
            .input('nombre', sql.NVarChar(100), nombre)
            .input('email', sql.NVarChar(100), email)
            .input('passwordHash', sql.NVarChar(255), passwordHash)
            .input('rolId', sql.Int, rolId)
            .query(`
                INSERT INTO Usuarios (RolID, Email, PasswordHash, Nombre, Activo)
                VALUES (@rolId, @email, @passwordHash, @nombre, 1)
            `);

        // 3. Responder
        if (result.rowsAffected[0] > 0) {
            return res.status(201).json({ message: 'User registered successfully.' });
        } else {
            return res.status(500).json({ message: 'User registration failed.' });
        }

    } catch (err) {
        // Manejo de error de duplicidad (ej: email ya existe)
        if (err.number === 2627) { // 2627 es el código de error de índice único en SQL Server
            return res.status(409).json({ message: 'User with this email already exists.' });
        }
        console.error('SQL Error during registration:', err.message);
        return res.status(500).json({ message: 'Server error during registration.' });
    }
}

/**
 * Autentica un usuario y genera un JWT.
 * @param {object} req - Objeto de solicitud de Express.
 * @param {object} res - Objeto de respuesta de Express.
 * @param {sql.ConnectionPool} dbPool - Pool de conexión a la DB.
 */
async function loginUser(req, res, dbPool) {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ message: 'Email and password are required.' });
    }

    try {
        // 1. Buscar usuario por email y obtener sus datos y rol
        const request = dbPool.request();
        const result = await request
            .input('email', sql.NVarChar(100), email)
            .query(`
                SELECT u.UsuarioID, u.PasswordHash, r.NombreRol, u.nombre
                FROM Usuarios u
                JOIN Roles r ON u.RolID = r.RolID
                WHERE u.Email = @email AND u.Activo = 1
            `);

        const user = result.recordset[0];

        // 2. Verificar existencia y contraseña
        if (!user) {
            return res.status(401).json({ message: 'Invalid credentials or user is inactive.' });
        }

        const isMatch = await bcrypt.compare(password, user.PasswordHash);

        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid credentials.' });
        }

        // 3. Generar JWT
        const token = jwt.sign(
            { id: user.UsuarioID, rol: user.NombreRol, nombre: user.nombre },
            JWT_SECRET,
            { expiresIn: '1h' } // Token expira en 1 día
        );

        // 4. Responder con el token
        res.json({
            token,
            user: {
                id: user.UsuarioID,
                name: user.Nombre,
                email: email,
                role: user.NombreRol
            }
        });

    } catch (err) {
        console.error('SQL Error during login:', err.message);
        return res.status(500).json({ message: 'Server error during login.' });
    }
}

/**
 * Verifica si el token JWT es válido y devuelve los datos del usuario
 */
const verifyToken = async (req, res, dbPool) => {
    try {
        // Obtener el token del header
        const authHeader = req.headers.authorization;
        
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ 
                success: false, 
                message: 'Token no proporcionado' 
            });
        }

        const token = authHeader.substring(7); // Remover "Bearer "

        // Verificar el token
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'tu-secret-key');
        
        // Buscar el usuario en la base de datos para obtener datos actualizados
        const userQuery = `
             SELECT u.UsuarioID, u.nombre, u.email, r.NombreRol as NombreRol
            FROM usuarios u
            INNER JOIN roles r ON u.RolID = r.RolID
            WHERE u.UsuarioID = @userId AND u.activo = 1`;
        
        const userResult = await dbPool.request()
            .input('userId', sql.Int, decoded.id)
            .query(userQuery);

        if (userResult.recordset.length === 0) {
            return res.status(401).json({ 
                success: false, 
                message: 'Usuario no encontrado' 
            });
        }

        const user = userResult.recordset[0];

        res.json({
            success: true,
            user: {
                id: user.id,
                nombre: user.nombre,
                email: user.email,
                NombreRol: user.NombreRol
            }
        });

    } catch (error) {
        console.error('Error en verifyToken:', error);
        
        if (error.name === 'JsonWebTokenError') {
            return res.status(401).json({ 
                success: false, 
                message: 'Token inválido' 
            });
        }
        
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ 
                success: false, 
                message: 'Token expirado' 
            });
        }

        res.status(500).json({ 
            success: false, 
            message: 'Error del servidor' 
        });
    }
};

module.exports = {
    registerUser,
    loginUser,
    verifyToken
};