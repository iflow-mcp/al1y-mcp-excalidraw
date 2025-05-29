import puppeteer, { type Browser } from 'puppeteer';
import { createServer, Server } from 'http';
import { readFile, stat } from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ScreenshotOptions {
    width?: number;
    height?: number;
    quality?: number;
    format?: string;
}

interface ExcalidrawData {
    elements: any[];
    screenshot: Buffer;
    processed?: any; 
}

// Simple in-memory storage for current diagram
let currentDiagram: any = null;

export async function createWebServer(filePath: string): Promise<{ server: Server; port: number }> {
    return new Promise((resolve, reject) => {
        const server = createServer(async (req, res) => {
            try {
                const url = new URL(req.url!, `http://localhost`);
                let requestPath = url.pathname;
                
                // Handle minimal API endpoints for diagram persistence
                if (requestPath.startsWith('/api/')) {
                    res.setHeader('Content-Type', 'application/json');
                    res.setHeader('Access-Control-Allow-Origin', '*');
                    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
                    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
                    
                    if (req.method === 'OPTIONS') {
                        res.writeHead(200);
                        res.end();
                        return;
                    }
                    
                    if (requestPath === '/api/current-diagram' && req.method === 'GET') {
                        res.writeHead(200);
                        res.end(JSON.stringify(currentDiagram || { elements: [], appState: {} }));
                        return;
                    }
                    
                    if (requestPath === '/api/current-diagram' && req.method === 'POST') {
                        let body = '';
                        req.on('data', chunk => {
                            body += chunk.toString();
                        });
                        req.on('end', () => {
                            try {
                                currentDiagram = JSON.parse(body);
                                res.writeHead(200);
                                res.end(JSON.stringify({ success: true }));
                            } catch (error) {
                                res.writeHead(400);
                                res.end(JSON.stringify({ error: 'Invalid JSON' }));
                            }
                        });
                        return;
                    }
                    
                    res.writeHead(404);
                    res.end(JSON.stringify({ error: 'API endpoint not found' }));
                    return;
                }
                
                // If requesting the root, serve the specified file
                if (requestPath === '/') {
                    requestPath = filePath;
                }
                
                // Remove query parameters
                requestPath = requestPath.split('?')[0];
                
                // Construct full file path
                const fullPath = path.join(__dirname, "..", "..", 'dist', requestPath);
                
                try {
                    // Check if file exists
                    await stat(fullPath);
                    
                    // Read file
                    const content = await readFile(fullPath);
                    
                    // Set content type based on file extension
                    const ext = path.extname(fullPath).toLowerCase();
                    const contentTypes: { [key: string]: string } = {
                        '.html': 'text/html',
                        '.js': 'application/javascript',
                        '.css': 'text/css',
                        '.json': 'application/json',
                        '.png': 'image/png',
                        '.jpg': 'image/jpeg',
                        '.gif': 'image/gif',
                        '.svg': 'image/svg+xml',
                        '.ico': 'image/x-icon'
                    };
                    
                    const contentType = contentTypes[ext] || 'text/plain';
                    
                    res.writeHead(200, { 
                        'Content-Type': contentType,
                        'Cache-Control': 'no-cache'
                    });
                    res.end(content);
                    
                } catch (fileError) {
                    // File not found, serve the main HTML file for SPA routing
                    try {
                        const indexPath = path.join(__dirname, "..", "..", 'dist', filePath);
                        const indexContent = await readFile(indexPath);
                        res.writeHead(200, { 'Content-Type': 'text/html' });
                        res.end(indexContent);
                    } catch (indexError) {
                        res.writeHead(404, { 'Content-Type': 'text/plain' });
                        res.end('404 Not Found - Please run "npm run build" first');
                    }
                }
                
            } catch (error) {
                console.error('Server error:', error);
                res.writeHead(500, { 'Content-Type': 'text/plain' });
                res.end('Internal Server Error');
            }
        });

        server.listen(0, () => {
            const address = server.address();
            if (address && typeof address !== 'string') {
                resolve({ server, port: address.port });
            } else {
                reject(new Error('Could not get server port'));
            }
        });

        server.on('error', reject);
    });
}

async function processScreenshot(screenshotBuffer: Buffer): Promise<any> {
    // TODO: Implement your screenshot processing logic here
    // This could include image manipulation, OCR, analysis, etc.
    
    // Example processing (you can replace this with your actual logic):
    const processed = {
        size: screenshotBuffer.length,
        timestamp: new Date().toISOString(),
        format: 'PNG',
        // Add your processing results here
    };
    
    return processed;
}

/**
 * Function to convert a Mermaid diagram to an Excalidraw diagram and screenshot
 * @param mermaidDiagram - The Mermaid diagram text to convert
 * @param options - Screenshot options
 * @returns Promise with screenshot buffer and processed data
 */
export async function convertMermaidToExcalidraw(
    mermaidDiagram: string,
    options: ScreenshotOptions = {}
): Promise<ExcalidrawData> {
    let server: Server | null = null;
    let browser: Browser | null = null;
    
    try {
        console.log('🚀 Starting Mermaid diagram conversion...');
        
        // Check if dist folder exists
        try {
            await stat(path.join(__dirname, "..", "..", 'dist'));
            console.log('✅ Built React app found in dist/');
        } catch {
            throw new Error('No built React app found. Please run "npm run build" first.');
        }
        
        // Create and start the web server
        const serverInfo = await createWebServer("/screenshot/index.html");
        server = serverInfo.server;
        const targetUrl = `http://localhost:${serverInfo.port}`;
        console.log(`✅ Web server started on ${targetUrl}`);
        
        // Launch browser
        browser = await puppeteer.launch({
            headless: true,
            defaultViewport: { 
                width: options.width || 1400, 
                height: options.height || 900 
            }
        });
        
        const page = await browser.newPage();
        console.log('✅ Browser launched');
        
        // Navigate to the target URL
        await page.goto(targetUrl, { waitUntil: 'networkidle0' });
        console.log('✅ Page loaded');
        
        // Wait for React app and Excalidraw to load
        await page.waitForSelector('#root > div', { timeout: 30000 });
        console.log('✅ React app loaded');
        
        // Wait for export functions to be available
        await page.waitForFunction(() => (window as any).updateMermaidDiagram && (window as any).exportExcalidraw);
        console.log('✅ Export functions available');
        
        // Send the diagram to the web app
        console.log('🔄 Updating Mermaid diagram...');
        await page.evaluate(async (diagram) => {
            await (window as any).updateMermaidDiagram(diagram);
        }, mermaidDiagram);
        
        // Wait for the diagram to finish loading and elements to be available
        await page.waitForFunction(() => !(window as any).isLoading() && (window as any).hasElements(), { timeout: 15000 });
        console.log('✅ New diagram processed and ready');
        
        // Additional wait to ensure everything is rendered
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        console.log('🎯 Converting to Excalidraw...');
        const {screenshotBuffer, elements} = await page.evaluate(async () => {
            try {
                const {screenshot, elements} = await (window as any).exportExcalidraw();
                const arrayBuffer = await screenshot.arrayBuffer();
                const uint8Array = new Uint8Array(arrayBuffer);
                return {screenshotBuffer: Array.from(uint8Array), elements};
            } catch (error) {
                throw new Error(`Export failed: ${error instanceof Error ? error.message : String(error)}`);
            }
            });
            
        const screenshot = Buffer.from(screenshotBuffer as any);
        console.log('✅ Excalidraw diagram created');
        
        // Process the screenshot
        const processed = await processScreenshot(screenshot);
        console.log('✅ Excalidraw diagram processed');
        
        return {
            elements,
            screenshot,
            processed
        };
        
    } catch (error) {
        console.error('❌ Error in Excalidraw conversion:', error);
        throw error;
    } finally {
        // Cleanup
        if (browser) {
            await browser.close();
            console.log('✅ Browser closed');
        }
        if (server) {
            server.close();
            console.log('✅ Server closed');
        }
    }
}
