# EventosESPOL

Plataforma web para gestionar eventos y actividades de ESPOL: publicación de eventos, inscripción con control de cupos y calificación de cada actividad.

Proyecto del segundo parcial de **Lenguajes de Programación** (ESPOL, 2026 II).

## Integrantes

| Integrante | Requerimientos |
|---|---|
| Pablo Chacón | Crear un evento · Ver eventos |
| Danna Ayala | Inscribirse a un evento · Ver mis inscripciones |
| Jack Vera | Calificar un evento · Ver calificaciones de un evento |

## Tecnologías

- **Backend:** PHP nativo (API REST que responde en JSON)
- **Frontend:** HTML, CSS, JavaScript y Bootstrap 5, conectado al backend con `fetch`
- **Datos:** archivos JSON en `backend/data/`

## Estructura

```
EventosESPOL/
├── backend/
│   ├── api/
│   │   ├── eventos.php          # Pablo Chacón
│   │   ├── inscripciones.php    # Danna Ayala
│   │   └── calificaciones.php   # Jack Vera
│   └── data/
│       ├── eventos.json
│       ├── inscripciones.json
│       └── calificaciones.json
├── frontend/
│   ├── index.html               # Pablo Chacón (catálogo de eventos)
│   ├── crear-evento.html        # Pablo Chacón
│   ├── detalle-evento.html      # Danna Ayala
│   ├── mis-inscripciones.html   # Danna Ayala
│   ├── calificar.html           # Jack Vera
│   ├── css/
│   │   └── estilos.css          # estilos compartidos
│   └── js/
│       ├── eventos.js           # Pablo Chacón
│       ├── inscripciones.js     # Danna Ayala
│       └── calificaciones.js    # Jack Vera
└── README.md
```

## Cómo ejecutar

Requisitos: PHP 8 con la extensión `mbstring`.

El servidor se levanta desde la carpeta principal del proyecto, así el frontend y la API corren juntos:

```bash
sudo apt install php8.3-cli php8.3-mbstring
php -S localhost:8000
```

En Windows (PowerShell):

```powershell
winget install PHP.PHP.8.3
php -S 127.0.0.1:8000
```

- **Frontend:** `http://localhost:8000/frontend/index.html`
- **API:** `http://localhost:8000/backend/api/`

Si Postman muestra `ECONNREFUSED`, use `127.0.0.1` en lugar de `localhost`.

## Frontend

| Pantalla | Archivo | Responsable | Descripción |
|---|---|---|---|
| Catálogo de eventos | `index.html` | Pablo Chacón | Tarjetas con los eventos próximos, filtro por categoría y etiqueta "Sin cupos" |
| Crear evento | `crear-evento.html` | Pablo Chacón | Formulario con los 7 campos, validaciones y mensaje de éxito |
| Detalle e inscripción | `detalle-evento.html` | Danna Ayala | Lee el id de la URL y muestra los datos y cupos del evento; formulario para inscribirse con el correo institucional, mensajes de éxito y error, botón bloqueado si no hay cupos y botón "Ver y calificar" |
| Mis inscripciones | `mis-inscripciones.html` | Danna Ayala | Consulta por correo institucional y muestra en una tabla los eventos inscritos (evento, fecha, hora y lugar) con enlace al detalle |
| Calificar y ver calificaciones | `calificar.html` | Jack Vera | Lee el id de la URL y muestra el promedio con estrellas, el total de calificaciones y los comentarios del evento; formulario para calificar con el correo institucional, puntuación del 1 al 5 y comentario opcional, con mensajes de éxito y error y actualización del promedio al calificar |

## Endpoints

Las rutas son relativas a `http://localhost:8000/backend`.

### Eventos (`/api/eventos.php`)

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/eventos.php` | Lista los eventos próximos ordenados por fecha |
| GET | `/api/eventos.php?categoria=Taller` | Lista los eventos de una categoría |
| POST | `/api/eventos.php` | Crea un evento nuevo |

Ejemplo de body para crear un evento:

```json
{
  "nombre": "Taller de Git y GitHub",
  "descripcion": "Aprende a usar Git y GitHub para trabajar en equipo",
  "fecha": "2026-12-15",
  "hora": "10:00",
  "lugar": "Laboratorio FIEC",
  "categoria": "Taller",
  "cupos": 30
}
```

Categorías válidas: `Charla`, `Taller`, `Feria`, `Competencia`, `Club`.

### Inscripciones (`/api/inscripciones.php`)

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/api/inscripciones.php` | Inscribe a un estudiante en un evento y resta un cupo disponible |
| GET | `/api/inscripciones.php?correo=usuario@espol.edu.ec` | Lista los eventos en los que está inscrito el estudiante |

Ejemplo de body para inscribirse:

```json
{
  "evento_id": 1,
  "correo": "daayala@espol.edu.ec"
}
```

Validaciones del POST (responde `400` con el motivo si alguna falla):

- `evento_id` y `correo` son obligatorios.
- El correo debe ser institucional (`@espol.edu.ec`).
- El evento debe existir en `eventos.json`.
- El estudiante no puede inscribirse dos veces en el mismo evento.
- El evento debe tener cupos disponibles.

Si todo es correcto, guarda la inscripción en `inscripciones.json`, resta 1 a `cupos_disponibles` del evento y responde `201`. El GET devuelve el nombre, fecha, hora y lugar de cada evento inscrito, ordenados por fecha.

### Calificaciones (`/api/calificaciones.php`)

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/api/calificaciones.php` | Registra la calificación de un estudiante a un evento en el que está inscrito |
| GET | `/api/calificaciones.php?evento_id=2` | Devuelve el promedio, el total de calificaciones y los comentarios de un evento |

Ejemplo de body para calificar:

```json
{
  "evento_id": 2,
  "correo": "jvera@espol.edu.ec",
  "puntuacion": 5,
  "comentario": "Muy buena charla, el expositor explicó todo de forma clara"
}
```

Validaciones del POST (responde `400` con el motivo si alguna falla):

- `evento_id`, `correo` y `puntuacion` son obligatorios (el comentario es opcional).
- La puntuación debe ser un número entero del 1 al 5.
- El estudiante debe estar inscrito en el evento (se revisa `inscripciones.json`).
- El estudiante no puede calificar dos veces el mismo evento.

Si todo es correcto, guarda la calificación en `calificaciones.json` y responde `201`. El GET devuelve el nombre del evento, el promedio (con dos decimales), el total de calificaciones y la lista de comentarios.

## Avances

| Avance | Implementación | Responsable | Estado |
|---|---|---|---|
| 1 | Crear un evento | Pablo Chacón | hecho |
| 1 | Ver eventos con filtro por categoría | Pablo Chacón | hecho |
| 1 | Inscribirse a un evento | Danna Ayala | hecho |
| 1 | Ver mis inscripciones | Danna Ayala | hecho |
| 1 | Calificar un evento | Jack Vera | hecho |
| 1 | Ver calificaciones de un evento | Jack Vera | hecho |
| 2 | Catálogo de eventos con filtro por categoría | Pablo Chacón | hecho |
| 2 | Formulario para crear un evento | Pablo Chacón | hecho |
| 2 | Detalle del evento e inscripción | Danna Ayala | hecho |
| 2 | Mis inscripciones | Danna Ayala | hecho |
| 2 | Calificar un evento y ver calificaciones | Jack Vera | hecho |