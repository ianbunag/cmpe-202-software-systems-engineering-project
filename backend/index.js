import express from 'express';
import cors from './middlewares/cors.js';
import notFound from './middlewares/not-found.js';
import errorHandler from './middlewares/error-handler.js';
import authRouter from './routes/auth.js';
import customerRouter from './routes/customer.js';
import hostRouter from './routes/host.js';
import adminRouter from './routes/admin.js';
import examplesRouter from './routes/examples.js';
import utilitiesRouter from './routes/utilities.js';

const app = express();
const port = 3001;

app.set('json spaces', 2);

app.use(cors);
app.use(express.json());
app.use('/auth', authRouter);
app.use('/customer', customerRouter);
app.use('/host', hostRouter);
app.use('/admin', adminRouter);
app.use('/utilities', utilitiesRouter);
app.use('/examples', examplesRouter);
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok' });
});
app.get('/version', (req, res) => {
    res.status(200).json({
        service: 'backend',
        version: process.env.npm_package_version || '1.0.0',
        commitSha: process.env.COMMIT_SHA || 'development',
        buildTime: process.env.BUILD_TIME || null,
    });
});
app.use(notFound);
app.use(errorHandler);

app.listen(port, () => {
    console.log(`App listening on port ${port}`);
});
