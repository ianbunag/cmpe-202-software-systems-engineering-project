import {sendNotFound} from '../utils/http-responses.js';

export default function notFound(req, res) {
    sendNotFound(res, `Route ${req.method} ${req.originalUrl} not found.`);
}
