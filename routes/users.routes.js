const express = require('express');
const { getUsers, getArea, getRoles, createUser, updateUser, deleteUser } = require('../controller/users.controller');
const { protect, adminGuard } = require('../middleware/auth.middleware');

/**
 * Función que crea y devuelve el router de usuarios.
 * @param {sql._connectionPool} dbPool - Pool de conexión a la DB.
 * @returns {express.Router} El router de Express configurado.
 */
module.exports = function(dbPool) {
    const router = express.Router();

    // GET /api/users - Obtener todos los usuarios (solo administradores)
    //router.get('/', (req, res) => getUsers(req, res, dbPool));
    router.get('/', protect,  (req, res) => getUsers(req, res, dbPool));

    // GET /api/users - Obtener toda las Areas (solo administradores)
    router.get('/area', protect,  (req, res) => getArea(req, res, dbPool));

    // GET /api/users - Obtener todo los Roles (solo administradores)
    router.get('/roles', protect,  (req, res) => getRoles(req, res, dbPool));

    // POST /api/users - Crear nuevo usuario (solo administradores)
    //router.post('/', (req, res) => createUser(req, res, dbPool));
    router.post('/', protect, adminGuard, (req, res) => createUser(req, res, dbPool));

    // PUT /api/users/:id - Actualizar usuario (solo administradores)
    //router.put('/:id', (req, res) => updateUser(req, res, dbPool));
    router.put('/:id', protect, adminGuard, (req, res) => updateUser(req, res, dbPool));

    // DELETE /api/users/:id - Eliminar usuario (solo administradores)
    //router.delete('/:id', (req, res) => deleteUser(req, res, dbPool));
    router.delete('/:id', protect, adminGuard, (req, res) => deleteUser(req, res, dbPool));

    return router;
};