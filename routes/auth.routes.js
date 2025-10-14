// auth.routes.js

const express = require('express');
const { registerUser, loginUser, verifyToken } = require('../controller/auth.controller');

/**
 * Función que crea y devuelve el router de autenticación.
 * El pool de conexión a la base de datos se inyecta para que los controladores puedan usarlo.
 * @param {sql._connectionPool} dbPool - Pool de conexión a la DB.
 * @returns {express.Router} El router de Express configurado.
 */
module.exports = function(dbPool) {
    const router = express.Router();

    // RUTA POST /api/auth/register
    // Registra un nuevo usuario (solo para configuración inicial o administradores)
    router.post('/register', (req, res) => registerUser(req, res, dbPool));

    // RUTA POST /api/auth/login
    // Inicia sesión (requiere email, password) y devuelve JWT
    router.post('/login', (req, res) => loginUser(req, res, dbPool));

    // RUTA GET /api/auth/verify
    // Verifica si el token JWT es válido y devuelve los datos del usuario
    router.get('/verify', (req, res) => verifyToken(req, res, dbPool));

    return router;
};