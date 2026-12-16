# store_reviews_dashboard

Dashboard público de las reseñas de la app (App Store y Google Play), publicado con
GitHub Pages. Es una página estática: lee `data/reviews.csv` en el navegador y dibuja
KPIs, gráficos y la tabla de comentarios, con filtros por SO, versión, estrellas y texto.

Este repo **no obtiene datos**. `data/reviews.csv` lo actualiza cada día el repo privado
`store_reviews_ba` (workflow con deploy key). Credenciales y lógica de obtención viven
solo allí.

## Contenido

| Ruta | Descripción |
|---|---|
| `index.html`, `css/style.css` | Página y estilos |
| `js/data.js` | Lógica pura: CSV, filtros y agregados (probada) |
| `js/app.js` | Interfaz y gráficos |
| `vendor/chart.umd.min.js` | Chart.js 4.4.7 (MIT), incluido para no depender de un CDN |
| `data/reviews.csv` | Datos. No editar a mano, se sobrescribe cada día |

El CSV público no incluye el nombre del autor ni columnas internas.

## Puesta en marcha

1. Settings → Pages → Source: **Deploy from a branch** → Branch `main`, carpeta `/ (root)`.
2. Settings → Deploy keys: agrega la clave pública con **Allow write access**.
3. La URL queda en `https://adrian1112.github.io/store_reviews_dashboard/`.

Cada push del repo privado a `data/reviews.csv` dispara el despliegue de Pages.

## Ver en local

```bash
python3 -m http.server 8000
# abrir http://localhost:8000
```

(Abrir `index.html` con doble clic no funciona: el navegador bloquea `fetch` de archivos locales.)

## Pruebas

```bash
# macOS (sin instalar nada)
/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc tests/data.test.js
# o, con Node
node tests/data.test.js
```

## Seguridad

Los comentarios son texto de terceros. `js/app.js` los inserta siempre con `textContent`,
nunca con `innerHTML`. Mantén esa regla al modificar la tabla.
