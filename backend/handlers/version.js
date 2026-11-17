import os from 'os';

export function getServerIp() {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
        for (const net of interfaces[name] || []) {
            if (net.family === 'IPv4' && !net.internal) {
                return net.address;
            }
        }
    }
    return '127.0.0.1';
}

export function getVersion(req, res) {
    res.status(200).json({
        service: 'backend',
        version: process.env.npm_package_version || '1.0.0',
        commitSha: process.env.COMMIT_SHA || 'development',
        buildTime: process.env.BUILD_TIME || null,
        hostname: os.hostname(),
        serverIp: getServerIp(),
    });
}
