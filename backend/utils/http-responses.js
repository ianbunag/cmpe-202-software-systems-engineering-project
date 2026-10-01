export function sendNotFound(res, message = 'Resource not found.') {
    return res.status(404).json({
        success: false,
        message,
    });
}
