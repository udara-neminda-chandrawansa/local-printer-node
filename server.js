const cors = require("cors");
const express = require("express");
const bodyParser = require("body-parser");
const fs = require("fs");
const path = require("path");
const { exec } = require("child_process");
const { promisify } = require("util");

const execAsync = promisify(exec);
const app = express();
const PORT = 3000;

app.use(cors({
    origin: true,
    credentials: true
}));

app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));

// Status route
app.get("/status", (req, res) => {
    res.json({ status: "Server is running", service: "print-server" });
});

// Print route - fixed version
app.post("/print", async (req, res) => {
    try {
        const { html_content } = req.body;

        if (!html_content) {
            return res.status(400).json({ error: "html_content is required" });
        }

        console.log('[PRINT] Received print request, size:', (html_content.length / 1024).toFixed(2), 'KB');

        // Save HTML to temporary file
        const tempHtmlFile = path.join('/tmp', `print_${Date.now()}.html`);
        fs.writeFileSync(tempHtmlFile, html_content, 'utf-8');
        console.log('[PRINT] Saved HTML to:', tempHtmlFile);

        const printer = process.env.PRINTER_NAME || 'default';

        // Try wkhtmltopdf first (best for receipts)
        try {
            const tempPdfFile = path.join('/tmp', `print_${Date.now()}.pdf`);
            await execAsync(`wkhtmltopdf --quiet "${tempHtmlFile}" "${tempPdfFile}"`);
            console.log('[PRINT] Generated PDF:', tempPdfFile);

            // Send to printer
            await execAsync(`lp -d "${printer}" "${tempPdfFile}"`);
            console.log('[PRINT] Sent to printer:', printer);

            // Cleanup
            fs.unlinkSync(tempHtmlFile);
            fs.unlinkSync(tempPdfFile);

            return res.json({ 
                success: true, 
                message: "Print job sent to printer",
                printer: printer
            });

        } catch (wkhtmlError) {
            console.warn('[PRINT] wkhtmltopdf failed, trying lp directly...');

            // Fallback: Send HTML directly to printer
            try {
                await execAsync(`lp -d "${printer}" "${tempHtmlFile}"`);
                console.log('[PRINT] Sent HTML to printer:', printer);
                fs.unlinkSync(tempHtmlFile);

                return res.json({ 
                    success: true, 
                    message: "Print job sent to printer (HTML mode)",
                    printer: printer,
                    warning: "Using HTML mode - consider installing wkhtmltopdf for better results"
                });

            } catch (lpError) {
                console.error('[PRINT] LP command failed:', lpError.message);
                
                // Last fallback: Save to file
                const outputDir = path.join(process.cwd(), 'printed_receipts');
                if (!fs.existsSync(outputDir)) {
                    fs.mkdirSync(outputDir, { recursive: true });
                }
                
                const outputFile = path.join(outputDir, `receipt_${Date.now()}.html`);
                fs.copyFileSync(tempHtmlFile, outputFile);
                fs.unlinkSync(tempHtmlFile);
                
                console.log('[PRINT] No printer available, saved to:', outputFile);

                return res.json({ 
                    success: true, 
                    message: "Saved to file (no printer available)",
                    file: outputFile,
                    warning: "No printer detected. You can print manually from the file."
                });
            }
        }

    } catch (err) {
        console.error('[PRINT] Unexpected error:', err.message);
        res.status(500).json({ 
            error: err.message,
            details: process.env.NODE_ENV === 'development' ? err.stack : undefined
        });
    }
});

// Print route - fixed version
app.post("/print/front-products", async (req, res) => {
    try {
        const { html_content } = req.body;

        if (!html_content) {
            return res.status(400).json({ error: "html_content is required" });
        }

        console.log('[PRINT] Received print request, size:', (html_content.length / 1024).toFixed(2), 'KB');

        // Save HTML to temporary file
        const tempHtmlFile = path.join('/tmp', `print_${Date.now()}.html`);
        fs.writeFileSync(tempHtmlFile, html_content, 'utf-8');
        console.log('[PRINT] Saved HTML to:', tempHtmlFile);

        const printer = process.env.PRINTER_NAME || 'default';

        // Try wkhtmltopdf first (best for receipts)
        try {
            const tempPdfFile = path.join('/tmp', `print_${Date.now()}.pdf`);
            await execAsync(`wkhtmltopdf --quiet "${tempHtmlFile}" "${tempPdfFile}"`);
            console.log('[PRINT] Generated PDF:', tempPdfFile);

            // Send to printer
            await execAsync(`lp -d "${printer}" "${tempPdfFile}"`);
            console.log('[PRINT] Sent to printer:', printer);

            // Cleanup
            fs.unlinkSync(tempHtmlFile);
            fs.unlinkSync(tempPdfFile);

            return res.json({ 
                success: true, 
                message: "Print job sent to printer",
                printer: printer
            });

        } catch (wkhtmlError) {
            console.warn('[PRINT] wkhtmltopdf failed, trying lp directly...');

            // Fallback: Send HTML directly to printer
            try {
                await execAsync(`lp -d "${printer}" "${tempHtmlFile}"`);
                console.log('[PRINT] Sent HTML to printer:', printer);
                fs.unlinkSync(tempHtmlFile);

                return res.json({ 
                    success: true, 
                    message: "Print job sent to printer (HTML mode)",
                    printer: printer,
                    warning: "Using HTML mode - consider installing wkhtmltopdf for better results"
                });

            } catch (lpError) {
                console.error('[PRINT] LP command failed:', lpError.message);
                
                // Last fallback: Save to file
                const outputDir = path.join(process.cwd(), 'printed_receipts');
                if (!fs.existsSync(outputDir)) {
                    fs.mkdirSync(outputDir, { recursive: true });
                }
                
                const outputFile = path.join(outputDir, `receipt_${Date.now()}.html`);
                fs.copyFileSync(tempHtmlFile, outputFile);
                fs.unlinkSync(tempHtmlFile);
                
                console.log('[PRINT] No printer available, saved to:', outputFile);

                return res.json({ 
                    success: true, 
                    message: "Saved to file (no printer available)",
                    file: outputFile,
                    warning: "No printer detected. You can print manually from the file."
                });
            }
        }

    } catch (err) {
        console.error('[PRINT] Unexpected error:', err.message);
        res.status(500).json({ 
            error: err.message,
            details: process.env.NODE_ENV === 'development' ? err.stack : undefined
        });
    }
});

// Get available printers
app.get("/printers", async (req, res) => {
    try {
        const { stdout } = await execAsync("lpstat -p -d");
        const lines = stdout.split('\n').filter(l => l.trim());
        res.json({ printers: lines });
    } catch (err) {
        res.json({ 
            printers: ["default"],
            warning: "Could not detect printers - using default"
        });
    }
});

// Error handling
app.use((err, req, res, next) => {
    console.error('[ERROR]', err);
    res.status(500).json({ 
        error: err.message,
        stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
    });
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`
╔═════════════════════════════════════════╗
║  🖨️  Print Server Started Successfully  ║
║                                         ║
║  URL: http://localhost:${PORT}          ║
║  Status: http://localhost:${PORT}/status  ║
║  Printers: http://localhost:${PORT}/printers║
╚═════════════════════════════════════════╝

📋 Setup Requirements:
   1. Install wkhtmltopdf (optional, for PDF):
      Ubuntu/Debian: sudo apt-get install wkhtmltopdf
      macOS: brew install --cask wkhtmltopdf
      
   2. Printer must be available via 'lp' command
      Check: lpstat -p -d
      
   3. Set default printer (optional):
      export PRINTER_NAME="your_printer_name"

ℹ️  If no printer is available, receipts will be saved to ./printed_receipts/
    `);
});
