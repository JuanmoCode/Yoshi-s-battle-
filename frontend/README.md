# Yoshi's Battle — Frontend

Frontend de React, TypeScript, Vite y Phaser 3. React gestiona el menú, el HUD
y el flujo de peticiones; Phaser dibuja el tablero y anima las jugadas.

## Desarrollo local

Requiere Node.js 20.19+ (o 22.12+) y npm.

```bash
cd frontend
npm ci
cp .env.example .env.local
npm run dev
```

Inicia también FastAPI desde otra terminal:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn api:app --reload
```

El frontend usa `http://localhost:8000` en desarrollo si no se define
`VITE_API_URL`. El backend permite por defecto el origen local de Vite.

## Desplegar en Vercel

1. Importa el repositorio en Vercel.
2. Configura **Root Directory** como `frontend`.
3. Usa `npm run build` como comando de build y `dist` como directorio de salida
   (Vercel los detecta automáticamente como Vite).
4. Define la variable de entorno `VITE_API_URL` para Production, Preview y
   Development con la URL base del backend de Render, por ejemplo
   `https://yoshis-battle-api.onrender.com`.
5. En Render, añade el dominio de Vercel a `CORS_ORIGINS`. Incluye los orígenes
   de Preview que quieras permitir; deben ser orígenes completos, sin rutas.

No se fija una URL de backend de producción en el código. Vite incluirá los
recursos de `public/assets/` en el build. No hace falta una regla SPA en Vercel:
la interfaz no usa rutas de URL.

## API utilizada

La capa HTTP de `src/services/api.ts` consume el contrato real de
`backend/api.py`: `POST /api/partidas`, `GET /api/partidas/{id}`,
`GET /api/partidas/{id}/movimientos-validos`,
`POST /api/partidas/{id}/movimientos`,
`POST /api/partidas/{id}/turno-maquina` y
`GET /api/partidas/{id}/resultado`. Valida las respuestas y muestra errores de
red, timeout, estado HTTP o JSON inválido. Al abrir la app también consulta
`/health` en segundo plano para despertar el servicio de Render mientras se
muestra el menú; no bloquea la interfaz ni la creación de la partida.

## Assets

Los fondos limpios y los spritesheets transparentes se cargan desde
`public/assets/`. Los cuatro spritesheets de Yoshis son imágenes de 192×192 con
frames de 48×48. No hay un spritesheet transparente de plataformas/nubes,
monedas ni efectos; las monedas y las nubes se dibujan temporalmente con
gráficos de Phaser. Los paneles y elementos UI disponibles son JPEG con el
damero de transparencia incrustado, así que los paneles de interfaz se
construyen con CSS en lugar de mostrar ese damero.

Ejecuta `npm run build` para comprobar los tipos y generar `dist/`.
