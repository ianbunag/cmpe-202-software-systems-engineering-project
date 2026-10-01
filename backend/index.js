import express from 'express';
import cors from './middlewares/cors.js';
import examplesRouter from './routes/examples.js';
import utilitiesRouter from './routes/utilities.js';

const app = express();
const port = 3001;

app.use(cors);
app.use('/utilities', utilitiesRouter);
app.use('/examples', examplesRouter);

app.listen(port, () => {
    console.log(`Example app listening on port ${port}`);
});
