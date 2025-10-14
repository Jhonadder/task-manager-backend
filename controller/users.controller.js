const sql = require('mssql');
const bcrypt = require('bcryptjs');

/**
 * Obtener todos los usuarios
 */
const getUsers = async (req, res, dbPool) => {
    try {
        const query = `
            SELECT 
                u.UsuarioID,
                u.nombre,
                u.email,
                u.activo,
                u.fechaCreacion,
                r.NombreRol as NombreRol,
                a.NombreArea as NombreArea
            FROM usuarios u
            INNER JOIN roles r ON u.RolID = r.RolID
            INNER JOIN Area a ON a.AreaID = u.AreaID
            where u.Activo=1
            ORDER BY u.fechaCreacion DESC
        `;

        const result = await dbPool.request().query(query);

        res.json({
            success: true,
            data: result.recordset
        });

    } catch (error) {
        console.error('Error en getUsers:', error);
        res.status(500).json({
            success: false,
            message: 'Error del servidor al obtener usuarios'
        });
    }
};

/**
 * Obtener toda las Areas
 */
const getArea = async (req, res, dbPool) => {
    try {
        const query = `
            SELECT 
                *
            FROM Area a
            ORDER BY a.AreaID ASC
        `;

        const result = await dbPool.request().query(query);

        res.json({
            success: true,
            data: result.recordset
        });

    } catch (error) {
        console.error('Error en getArea:', error);
        res.status(500).json({
            success: false,
            message: 'Error del servidor al obtener Areas'
        });
    }
};

/**
 * Obtener todo los Roles
 */
const getRoles = async (req, res, dbPool) => {
    try {
        const query = `
            SELECT 
                *
            FROM Roles a
            ORDER BY a.RolID ASC
        `;

        const result = await dbPool.request().query(query);

        res.json({
            success: true,
            data: result.recordset
        });

    } catch (error) {
        console.error('Error en getRoles:', error);
        res.status(500).json({
            success: false,
            message: 'Error del servidor al obtener Roles'
        });
    }
};

/**
 * Crear un nuevo usuario
 */
const createUser = async (req, res, dbPool) => {
    try {
        const { nombre, email, password, NombreRol, NombreArea, Activo } = req.body;


        // Validaciones básicas
        if (!nombre || !email || !password || !NombreRol || !NombreArea || !Activo) {
            return res.status(400).json({
                success: false,
                message: 'Todos los campos son requeridos'
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                success: false,
                message: 'La contraseña debe tener al menos 6 caracteres'
            });
        }

        // Verificar si el email ya existe
        const emailCheckQuery = 'SELECT UsuarioID FROM usuarios WHERE email = @email';
        
        const emailCheckResult = await dbPool.request()
            .input('email', sql.VarChar(255), email)
            .query(emailCheckQuery);

        if (emailCheckResult.recordset.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'El email ya está registrado'
            });
        }

        // Obtener el rol_id basado en NombreRol
        const roleQuery = 'SELECT rolid FROM roles WHERE nombrerol = @nombreRol';
        
        //console.log('rol',roleQuery);
        const roleResult = await dbPool.request()
            .input('nombreRol', sql.VarChar(50), NombreRol)
            .query(roleQuery);

        if (roleResult.recordset.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Rol no válido'
            });
        }

        const rol_id = roleResult.recordset[0].rolid;

        // Obtener el rol_id basado en NombreRol
        const areaQuery = 'SELECT areaid FROM area WHERE nombrearea = @nombreArea';

        const areaResult = await dbPool.request()
            .input('nombreArea', sql.VarChar(50), NombreArea)
            .query(areaQuery);

        if (areaResult.recordset.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Rol no válido'
            });
        }

        const area_id = areaResult.recordset[0].areaid;

        // Hash de la contraseña
        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(password, saltRounds);

        // Insertar nuevo usuario
        const insertQuery = `
            INSERT INTO usuarios (nombre, email, passwordHash, rolid, activo, fechaCreacion, AreaID)
            OUTPUT INSERTED.nombre, INSERTED.email, INSERTED.activo, INSERTED.fechaCreacion, INSERTED.AreaID
            VALUES (@nombre, @email, @password, @rolid, @Activo, GETDATE(), @areaid)
        `;
console.log('2',insertQuery);

        const insertResult = await dbPool.request()
            .input('nombre', sql.VarChar(255), nombre)
            .input('email', sql.VarChar(255), email)
            .input('password', sql.VarChar(255), hashedPassword)
            .input('rolid', sql.Int, rol_id)
            .input('areaid', sql.Int,area_id)
            .input('Activo', sql.Bit, Activo)
            .query(insertQuery);

        // Obtener el usuario creado con información del rol
        const userQuery = `
            SELECT 
                u.usuarioid,
                u.nombre,
                u.email,
                u.activo,
                u.fechaCreacion,
                r.nombrerol as NombreRol,
                a.nombreArea as NombreArea
            FROM usuarios u
            INNER JOIN roles r ON u.rolid = r.rolid
            INNER JOIN Area a on a.AreaID = u.AreaID
            WHERE u.usuarioid = @userId
        `;

        const userResult = await dbPool.request()
            .input('userId', sql.Int, insertResult.recordset[0].UsuarioID)
            .query(userQuery);

        res.status(201).json({
            success: true,
            message: 'Usuario creado exitosamente',
            data: userResult.recordset[0]
        });

    } catch (error) {
        console.error('Error en createUser:', error);
        res.status(500).json({
            success: false,
            message: 'Error del servidor al crear usuario'
        });
    }
};

/**
 * Actualizar un usuario
 */
const updateUser = async (req, res, dbPool) => {
    try {
        const userId = req.params.id;
        const { nombre, email, password, NombreRol, activo } = req.body;
        
        console.log('1', userId);
        console.log('2', req.body);

        // Verificar si el usuario existe
        const userCheckQuery = 'SELECT usuarioid FROM usuarios WHERE usuarioid = @userId';
                
        const userCheckResult = await dbPool.request()
            .input('userId', sql.Int, userId)
            .query(userCheckQuery);
            
        console.log('3', userCheckResult);

        if (userCheckResult.recordset.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Usuario no encontrado'
            });
        }

        let updateFields = [];
        let inputs = [];

        // Construir dinámicamente los campos a actualizar
        if (nombre !== undefined) {
            updateFields.push('nombre = @nombre');
            inputs.push({ name: 'nombre', type: sql.VarChar(255), value: nombre });
        }

        if (email !== undefined) {
            // Verificar si el email ya existe en otro usuario
            const emailCheckQuery = 'SELECT usuarioid FROM usuarios WHERE email = @email AND usuarioid != @userId';
            const emailCheckResult = await dbPool.request()
                .input('email', sql.VarChar(255), email)
                .input('userId', sql.Int, userId) // Cambiado de 'usuarioId' a 'userId'
                .query(emailCheckQuery);

            if (emailCheckResult.recordset.length > 0) {
                return res.status(400).json({
                    success: false,
                    message: 'El email ya está en uso por otro usuario'
                });
            }

            updateFields.push('email = @email');
            inputs.push({ name: 'email', type: sql.VarChar(255), value: email });
        }

        if (password !== undefined && password !== '') {
            if (password.length < 6) {
                return res.status(400).json({
                    success: false,
                    message: 'La contraseña debe tener al menos 6 caracteres'
                });
            }
            const saltRounds = 10;
            const hashedPassword = await bcrypt.hash(password, saltRounds);
            updateFields.push('passwordHash = @password'); // Cambiado a passwordHash para coincidir con tu BD
            inputs.push({ name: 'password', type: sql.VarChar(255), value: hashedPassword });
        }

        if (NombreRol !== undefined) {
            // Obtener el nuevo rol_id
            const roleQuery = 'SELECT rolid FROM roles WHERE nombrerol = @nombreRol'; // Cambiado a rolid
            const roleResult = await dbPool.request()
                .input('nombreRol', sql.VarChar(50), NombreRol)
                .query(roleQuery);

            if (roleResult.recordset.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Rol no válido'
                });
            }

            updateFields.push('rolid = @rolid');
            inputs.push({ name: 'rolid', type: sql.Int, value: roleResult.recordset[0].rolid }); // Cambiado a rolid
        }

        if (activo !== undefined) {
            updateFields.push('activo = @activo');
            inputs.push({ name: 'activo', type: sql.Bit, value: activo });
        }

        if (updateFields.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'No hay campos para actualizar'
            });
        }

        // Construir y ejecutar la query de actualización
        const updateQuery = `
            UPDATE usuarios 
            SET ${updateFields.join(', ')}
            WHERE usuarioid = @userId
        `;

        console.log('Update Query:', updateQuery); // Para debug

        const request = dbPool.request()
            .input('userId', sql.Int, userId);

        // Agregar todos los inputs dinámicos
        inputs.forEach(input => {
            request.input(input.name, input.type, input.value);
        });

        await request.query(updateQuery);

        // Obtener el usuario actualizado
        const userQuery = `
            SELECT 
                u.usuarioid,
                u.nombre,
                u.email,
                u.activo,
                u.fechaCreacion,
                r.nombrerol as NombreRol,
                a.nombrearea as NombreArea
            FROM usuarios u
            INNER JOIN roles r ON u.rolid = r.rolid
            INNER JOIN area a ON u.areaid = a.areaid
            WHERE u.usuarioid = @userId
        `;

        const userResult = await dbPool.request()
            .input('userId', sql.Int, userId)
            .query(userQuery);

        res.json({
            success: true,
            message: 'Usuario actualizado exitosamente',
            data: userResult.recordset[0]
        });

    } catch (error) {
        console.error('Error en updateUser:', error);
        res.status(500).json({
            success: false,
            message: 'Error del servidor al actualizar usuario'
        });
    }
};

/**
 * Eliminar un usuario (eliminación lógica)
 */
const deleteUser = async (req, res, dbPool) => {
    try {
        const userId = req.params.id;

        // Verificar si el usuario existe
        const userCheckQuery = 'SELECT usuarioid FROM usuarios WHERE usuarioid = @userId';
        const userCheckResult = await dbPool.request()
            .input('userId', sql.Int, userId)
            .query(userCheckQuery);

        if (userCheckResult.recordset.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Usuario no encontrado'
            });
        }

        // Eliminación lógica (desactivar usuario)
        const deleteQuery = `
            UPDATE usuarios 
            SET activo = 0 
            WHERE usuarioid = @userId
        `;

        await dbPool.request()
            .input('userId', sql.Int, userId)
            .query(deleteQuery);

        res.json({
            success: true,
            message: 'Usuario eliminado exitosamente'
        });

    } catch (error) {
        console.error('Error en deleteUser:', error);
        res.status(500).json({
            success: false,
            message: 'Error del servidor al eliminar usuario'
        });
    }
};

module.exports = {
    getUsers,
    getArea,
    createUser,
    updateUser,
    deleteUser
};