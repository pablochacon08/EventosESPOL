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
- **Frontend:** HTML, CSS, JavaScript y Bootstrap (siguiente avance)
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
└── README.md
```

## Cómo ejecutar

Requisitos: PHP 8 con la extensión `mbstring`.

```bash
sudo apt install php8.3-cli php8.3-mbstring
cd backend
php -S localhost:8000
```

La API queda disponible en `http://localhost:8000/api/`.

## Endpoints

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

Pendiente (Danna Ayala).

### Calificaciones (`/api/calificaciones.php`)

Pendiente (Jack Vera).

## Avances

| Avance | Implementación | Responsable | Estado |
|---|---|---|---|
| 1 | Crear un evento | Pablo Chacón | Completado |
| 1 | Ver eventos con filtro por categoría | Pablo Chacón | Completado |
| 1 | Inscribirse a un evento | Danna Ayala | pendiente |
| 1 | Ver mis inscripciones | Danna Ayala | pendiente |
| 1 | Calificar un evento | Jack Vera | pendiente |
| 1 | Ver calificaciones de un evento | Jack Vera | pendiente |