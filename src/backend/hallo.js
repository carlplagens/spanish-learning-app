import { createServer } from 'node:http';

const PORT = 3000;

const server = createServer((req, res) => {
  const zeit = new Date().toLocaleTimeString('de-DE');
  const browser = req.headers['user-agent'] ?? 'unbekannt';
  console.log(`[${zeit}] ${req.method} ${req.url} – ${browser}`);

  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(`<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8">
    <title>Hola</title>
  </head>
  <body>
    <h1>¡Hola, mundo!</h1>
  </body>
</html>`);
});

server.listen(PORT, () => {
  console.log(`Server läuft auf http://localhost:${PORT}`);
});
