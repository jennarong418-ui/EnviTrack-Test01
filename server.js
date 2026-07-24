const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 8080;

const MIME_TYPES = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'text/javascript',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.pdf': 'application/pdf',
    '.svg': 'image/svg+xml'
};

const server = http.createServer((req, res) => {
    const parsedUrl = new URL(req.url, `http://${req.headers.host}`);
    const pathname = parsedUrl.pathname;

    // --- API Routes ---
    if (pathname === '/api/feedback') {
        const feedbackDbPath = path.join(__dirname, 'data', 'feedback_database.json');
        
        // Setup CORS for local testing if needed
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

        if (req.method === 'OPTIONS') {
            res.writeHead(204);
            res.end();
            return;
        }

        if (req.method === 'GET') {
            fs.readFile(feedbackDbPath, 'utf8', (err, data) => {
                if (err) {
                    res.writeHead(500, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ error: 'Failed to read database' }));
                    return;
                }
                res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
                res.end(data);
            });
            return;
        }

        if (req.method === 'POST') {
            let body = '';
            req.on('data', chunk => {
                body += chunk.toString();
            });
            req.on('end', () => {
                try {
                    const newFeedback = JSON.parse(body);
                    fs.readFile(feedbackDbPath, 'utf8', (err, data) => {
                        let db = [];
                        if (!err && data) {
                            db = JSON.parse(data);
                        }
                        
                        newFeedback.id = Date.now();
                        newFeedback.timestamp = new Date().toISOString();
                        
                        db.unshift(newFeedback); // Add to top
                        
                        fs.writeFile(feedbackDbPath, JSON.stringify(db, null, 2), (err) => {
                            if (err) {
                                res.writeHead(500, { 'Content-Type': 'application/json' });
                                res.end(JSON.stringify({ error: 'Failed to write database' }));
                                return;
                            }
                            res.writeHead(201, { 'Content-Type': 'application/json' });
                            res.end(JSON.stringify({ success: true, feedback: newFeedback }));
                        });
                    });
                } catch (e) {
                    res.writeHead(400, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ error: 'Invalid JSON' }));
                }
            });
            return;
        }
        if (req.method === 'DELETE') {
            let body = '';
            req.on('data', chunk => {
                body += chunk.toString();
            });
            req.on('end', () => {
                try {
                    const { id, password } = JSON.parse(body);
                    if (password !== 'admin123') {
                        res.writeHead(401, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ error: 'Unauthorized: Incorrect password' }));
                        return;
                    }

                    fs.readFile(feedbackDbPath, 'utf8', (err, data) => {
                        if (err || !data) {
                            res.writeHead(500, { 'Content-Type': 'application/json' });
                            res.end(JSON.stringify({ error: 'Failed to read database' }));
                            return;
                        }
                        
                        let db = JSON.parse(data);
                        const initialLength = db.length;
                        db = db.filter(item => item.id !== id);
                        
                        if (db.length === initialLength) {
                            res.writeHead(404, { 'Content-Type': 'application/json' });
                            res.end(JSON.stringify({ error: 'Feedback not found' }));
                            return;
                        }
                        
                        fs.writeFile(feedbackDbPath, JSON.stringify(db, null, 2), (err) => {
                            if (err) {
                                res.writeHead(500, { 'Content-Type': 'application/json' });
                                res.end(JSON.stringify({ error: 'Failed to write database' }));
                                return;
                            }
                            res.writeHead(200, { 'Content-Type': 'application/json' });
                            res.end(JSON.stringify({ success: true, message: 'Deleted successfully' }));
                        });
                    });
                } catch (e) {
                    res.writeHead(400, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ error: 'Invalid JSON' }));
                }
            });
            return;
        }
    }
    // --- End API Routes ---

    let filePath = '.' + decodeURIComponent(pathname);
    if (filePath === './') {
        filePath = './index.html';
    }

    const extname = String(path.extname(filePath)).toLowerCase();
    const contentType = MIME_TYPES[extname] || 'application/octet-stream';

    fs.readFile(filePath, (error, content) => {
        if (error) {
            if (error.code == 'ENOENT') {
                res.writeHead(404, { 'Content-Type': 'text/html' });
                res.end('<h1>404 Not Found</h1>', 'utf-8');
            } else {
                res.writeHead(500);
                res.end('Sorry, check with the site admin for error: ' + error.code + ' ..\n');
            }
        } else {
            res.writeHead(200, { 
                'Content-Type': contentType,
                'Cache-Control': 'no-cache, no-store, must-revalidate'
            });
            res.end(content, 'utf-8');
        }
    });
});

let currentPort = PORT;

server.on('error', (e) => {
    if (e.code === 'EADDRINUSE') {
        console.log(`Port ${currentPort} is in use, trying ${currentPort + 1}...`);
        currentPort++;
        server.listen(currentPort);
    } else {
        console.error(e);
    }
});

server.listen(currentPort, () => {
    console.log(`Server running at http://localhost:${currentPort}/`);
    
    // Automatically open browser on Windows
    const { exec } = require('child_process');
    exec(`start http://localhost:${currentPort}`);
});
