import { Router, type IRouter } from "express";
import path from "path";
import fs from "fs";

const router: IRouter = Router();

router.get("/download-fattura", (req, res) => {
  const filePath = path.resolve(
    __dirname,
    "../../../../..",
    "IT05462590752_00001.xml"
  );

  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: "File non trovato" });
    return;
  }

  res.setHeader("Content-Type", "application/xml");
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="IT05462590752_00001.xml"'
  );
  res.sendFile(filePath);
});

router.get("/scarica", (_req, res) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.send(`<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Download Fattura Elettronica</title>
  <style>
    body { font-family: Arial, sans-serif; display: flex; flex-direction: column;
           align-items: center; justify-content: center; min-height: 100vh;
           margin: 0; background: #f5f5f5; }
    .card { background: white; padding: 40px 50px; border-radius: 12px;
            box-shadow: 0 4px 20px rgba(0,0,0,0.1); text-align: center; }
    h1 { color: #1a1a2e; font-size: 1.4rem; margin-bottom: 8px; }
    p { color: #555; margin-bottom: 28px; font-size: 0.95rem; }
    a.btn { display: inline-block; background: #0066cc; color: white;
            padding: 14px 32px; border-radius: 8px; text-decoration: none;
            font-size: 1rem; font-weight: bold; transition: background 0.2s; }
    a.btn:hover { background: #0052a3; }
    .filename { font-size: 0.82rem; color: #888; margin-top: 16px; }
  </style>
</head>
<body>
  <div class="card">
    <h1>&#128190; Fattura Elettronica</h1>
    <p>Clicca il pulsante per scaricare il file XML<br/>pronto per il portale dell&apos;Agenzia delle Entrate.</p>
    <a class="btn" href="/api/download-fattura">&#11015; Scarica XML</a>
    <div class="filename">IT05462590752_00001.xml</div>
  </div>
</body>
</html>`);
});

export default router;
