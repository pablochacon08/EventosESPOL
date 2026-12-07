<?php
// eventos.php - API de eventos (Pablo Chacón)
// GET  /api/eventos.php                  -> lista los eventos próximos
// GET  /api/eventos.php?categoria=Taller -> lista filtrada por categoría
// POST /api/eventos.php                  -> crea un evento nuevo (JSON en el body)

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// el navegador manda OPTIONS antes del POST cuando el frontend está en otro puerto
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

define('ARCHIVO_EVENTOS', __DIR__ . '/../data/eventos.json');
define('CATEGORIAS', ['Charla', 'Taller', 'Feria', 'Competencia', 'Club']);

date_default_timezone_set('America/Guayaquil');

// responde en JSON con el código HTTP indicado y termina la ejecución
function responder($codigo, $datos) {
    http_response_code($codigo);
    echo json_encode($datos, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    exit;
}

// lee el archivo JSON y devuelve el arreglo de eventos
function leerEventos() {
    if (!file_exists(ARCHIVO_EVENTOS)) {
        return [];
    }
    $contenido = file_get_contents(ARCHIVO_EVENTOS);
    $eventos = json_decode($contenido, true);
    return is_array($eventos) ? $eventos : [];
}

// guarda el arreglo de eventos en el archivo, bloqueándolo mientras escribe
function guardarEventos($eventos) {
    $json = json_encode($eventos, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    return file_put_contents(ARCHIVO_EVENTOS, $json, LOCK_EX) !== false;
}

// ---------- LECTURA: ver eventos ----------
function verEventos() {
    $eventos = leerEventos();
    $hoy = date('Y-m-d');

    // solo los eventos próximos (de hoy en adelante)
    $eventos = array_filter($eventos, function ($e) use ($hoy) {
        return $e['fecha'] >= $hoy;
    });

    // filtro opcional por categoría
    if (isset($_GET['categoria']) && trim($_GET['categoria']) !== '') {
        $categoria = trim($_GET['categoria']);
        if (!in_array($categoria, CATEGORIAS)) {
            responder(400, [
                'error' => 'Categoría no válida',
                'categorias_validas' => CATEGORIAS
            ]);
        }
        $eventos = array_filter($eventos, function ($e) use ($categoria) {
            return $e['categoria'] === $categoria;
        });
    }

    // ordenados por fecha y hora, del más cercano al más lejano
    usort($eventos, function ($a, $b) {
        return strcmp($a['fecha'] . ' ' . $a['hora'], $b['fecha'] . ' ' . $b['hora']);
    });

    responder(200, [
        'total' => count($eventos),
        'eventos' => array_values($eventos)
    ]);
}

// ---------- ESCRITURA: crear evento ----------
function crearEvento() {
    $datos = json_decode(file_get_contents('php://input'), true);
    if (!is_array($datos)) {
        responder(400, ['error' => 'El cuerpo de la petición debe ser un JSON válido']);
    }

    $campos = ['nombre', 'descripcion', 'fecha', 'hora', 'lugar', 'categoria', 'cupos'];
    $errores = [];

    // campos obligatorios
    foreach ($campos as $campo) {
        if (!isset($datos[$campo]) || trim((string) $datos[$campo]) === '') {
            $errores[] = "El campo '$campo' es obligatorio";
        }
    }

    if (empty($errores)) {
        // fecha con formato AAAA-MM-DD y que no sea pasada
        $fecha = DateTime::createFromFormat('Y-m-d', $datos['fecha']);
        if (!$fecha || $fecha->format('Y-m-d') !== $datos['fecha']) {
            $errores[] = 'La fecha debe tener el formato AAAA-MM-DD';
        } elseif ($datos['fecha'] < date('Y-m-d')) {
            $errores[] = 'La fecha del evento no puede ser anterior a hoy';
        }

        // hora con formato HH:MM
        $hora = DateTime::createFromFormat('H:i', $datos['hora']);
        if (!$hora || $hora->format('H:i') !== $datos['hora']) {
            $errores[] = 'La hora debe tener el formato HH:MM (24 horas)';
        }

        if (!in_array($datos['categoria'], CATEGORIAS)) {
            $errores[] = 'La categoría debe ser una de: ' . implode(', ', CATEGORIAS);
        }

        // cupos: número entero mayor que cero
        if (filter_var($datos['cupos'], FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]) === false) {
            $errores[] = 'El número de cupos debe ser un entero mayor que 0';
        }

        if (mb_strlen(trim($datos['nombre'])) > 100) {
            $errores[] = 'El nombre no puede tener más de 100 caracteres';
        }
    }

    if (!empty($errores)) {
        responder(400, ['error' => 'Datos inválidos', 'detalles' => $errores]);
    }

    $eventos = leerEventos();

    // el id es el mayor que exista + 1
    $ids = array_column($eventos, 'id');
    $nuevoId = empty($ids) ? 1 : max($ids) + 1;

    $cupos = (int) $datos['cupos'];
    $evento = [
        'id' => $nuevoId,
        'nombre' => trim($datos['nombre']),
        'descripcion' => trim($datos['descripcion']),
        'fecha' => $datos['fecha'],
        'hora' => $datos['hora'],
        'lugar' => trim($datos['lugar']),
        'categoria' => $datos['categoria'],
        'cupos' => $cupos,
        'cupos_disponibles' => $cupos, // Danna lo descuenta al inscribir
        'creado_en' => date('Y-m-d H:i:s')
    ];

    $eventos[] = $evento;
    if (!guardarEventos($eventos)) {
        responder(500, ['error' => 'No se pudo guardar el evento']);
    }

    responder(201, ['mensaje' => 'Evento creado correctamente', 'evento' => $evento]);
}

// ---------- según el método HTTP ----------
switch ($_SERVER['REQUEST_METHOD']) {
    case 'GET':
        verEventos();
        break;
    case 'POST':
        crearEvento();
        break;
    default:
        responder(405, ['error' => 'Método no permitido']);
}