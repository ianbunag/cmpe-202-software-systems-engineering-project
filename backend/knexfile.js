export default {
    client: 'mysql2',
    connection: {
        host: process.env.DB_HOST || '127.0.0.1',
        port: Number(process.env.DB_PORT) || 3306,
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASS || 'rootpassword',
        database: process.env.DB_NAME || 'cmpe202',
    },
    migrations: {
        directory: './migrations',
        tableName: 'knex_migrations',
        extension: 'js',
        loadExtensions: ['.js'],
        stub: './migration.stub.js',
    },
};
