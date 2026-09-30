import express from 'express';
import createKnex from 'knex';

const app = express();
const port = 3001;
const knex = createKnex({
    client: 'mysql2',
    connection: {
        host: process.env.DB_HOST,
        port: process.env.DB_PORT,
        user: process.env.DB_USER,
        password: process.env.DB_PASS,
        database: process.env.DB_NAME,
    },
});

app.get('/', (req, res) => {
    res.send('Hello World!');
});

app.get('/examples/knex', async (req, res) => {
    const data = await knex('example').first();

    res.json({
        success: true,
        data: data.value,
    });
});

app.listen(port, () => {
    console.log(`Example app listening on port ${port}`);
});
