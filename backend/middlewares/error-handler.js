export default function errorHandler(err, req, res, next) {
    if (res.headersSent) {
        return next(err);
    }

    console.error(err);

    const status = err.status || err.statusCode || 500;
    const message = err.message || 'Internal server error.';

    res.status(status).json({
        success: false,
        message,
    });
}
