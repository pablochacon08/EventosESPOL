<?php
// calificaciones.php - API de calificaciones (Jack Vera)
// POST /api/calificaciones.php              -> califica un evento en el que el estudiante está inscrito (JSON en el body)
// GET  /api/calificaciones.php?evento_id=1  -> devuelve el promedio, el total y los comentarios de un evento

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// el navegador manda OPTIONS antes del POST cuando el frontend está en otro puerto
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

define('ARCHIVO_CALIFICACIONES', __DIR__ . '/../data/calificaciones.json');
define('ARCHIVO_INSCRIPCIONES', __DIR__ . '/../data/inscripciones.json');
define('ARCHIVO_EVENTOS', __DIR__ . '/../data/eventos.json');

date_default_timezone_set('America/Guayaquil');

// responde en JSON con el código HTTP indicado y termina la ejecución
function responder($codigo, $datos) {
    http_response_code($codigo);
    echo json_encode($datos, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    exit;
}

// lee un archivo JSON y devuelve su arreglo (vacío si no existe)
function leerArchivo($ruta) {
    if (!file_exists($ruta)) {
        return [];
    }
    $datos = json_decode(file_get_contents($ruta), true);
    return is_array($datos) ? $datos : [];
}

// guarda un arreglo en un archivo JSON, bloqueándolo mientras escribe
function guardarArchivo($ruta, $datos) {
    $json = json_encode($datos, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    return file_put_contents($ruta, $json, LOCK_EX) !== false;
}

// ---------- ESCRITURA: calificar un evento ----------
function calificar() {
    $datos = json_decode(file_get_contents('php://input'), true);
    if (!is_array($datos)) {
        responder(400, ['error' => 'El cuerpo de la petición debe ser un JSON válido']);
    }

    // campos obligatorios (el comentario es opcional)
    $errores = [];
    foreach (['evento_id', 'correo', 'puntuacion'] as $campo) {
        if (!isset($datos[$campo]) || trim((string) $datos[$campo]) === '') {
            $errores[] = "El campo '$campo' es obligatorio";
        }
    }
    if (!empty($errores)) {
        responder(400, ['error' => 'Datos inválidos', 'detalles' => $errores]);
    }

    $eventoId = filter_var($datos['evento_id'], FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    $correo = strtolower(trim($datos['correo']));
    $puntuacion = filter_var($datos['puntuacion'], FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 5]]);
    $comentario = isset($datos['comentario']) ? trim((string) $datos['comentario']) : '';

    if ($eventoId === false) {
        responder(400, ['error' => 'El evento_id debe ser un entero mayor que 0']);
    }

    // la puntuación debe ser un número entero del 1 al 5
    if ($puntuacion === false) {
        responder(400, ['error' => 'La puntuación debe ser un número entero del 1 al 5']);
    }

    if (mb_strlen($comentario) > 300) {
        responder(400, ['error' => 'El comentario no puede tener más de 300 caracteres']);
    }

    $inscripciones = leerArchivo(ARCHIVO_INSCRIPCIONES);
    $calificaciones = leerArchivo(ARCHIVO_CALIFICACIONES);

    // el estudiante debe estar inscrito en ese evento
    $inscrito = false;
    foreach ($inscripciones as $inscripcion) {
        if ($inscripcion['evento_id'] === $eventoId && $inscripcion['correo'] === $correo) {
            $inscrito = true;
            break;
        }
    }
    if (!$inscrito) {
        responder(400, ['error' => 'El estudiante no está inscrito en este evento']);
    }

    // no puede calificar dos veces el mismo evento
    foreach ($calificaciones as $calificacion) {
        if ($calificacion['evento_id'] === $eventoId && $calificacion['correo'] === $correo) {
            responder(400, ['error' => 'El estudiante ya calificó este evento']);
        }
    }

    // el id es el mayor que exista + 1
    $ids = array_column($calificaciones, 'id');
    $nuevoId = empty($ids) ? 1 : max($ids) + 1;

    $calificacion = [
        'id' => $nuevoId,
        'evento_id' => $eventoId,
        'correo' => $correo,
        'puntuacion' => $puntuacion,
        'comentario' => $comentario,
        'fecha_calificacion' => date('Y-m-d H:i:s')
    ];
    $calificaciones[] = $calificacion;

    if (!guardarArchivo(ARCHIVO_CALIFICACIONES, $calificaciones)) {
        responder(500, ['error' => 'No se pudo guardar la calificación']);
    }

    responder(201, ['mensaje' => 'Calificación registrada correctamente', 'calificacion' => $calificacion]);
}

// ---------- LECTURA: ver calificaciones de un evento ----------
function verCalificaciones() {
    $valor = isset($_GET['evento_id']) ? trim($_GET['evento_id']) : '';

    if ($valor === '') {
        responder(400, ['error' => "El parámetro 'evento_id' es obligatorio"]);
    }
    $eventoId = filter_var($valor, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    if ($eventoId === false) {
        responder(400, ['error' => 'El evento_id debe ser un entero mayor que 0']);
    }

    // el evento debe existir
    $eventos = leerArchivo(ARCHIVO_EVENTOS);
    $eventosPorId = array_column($eventos, null, 'id');
    if (!isset($eventosPorId[$eventoId])) {
        responder(400, ['error' => 'El evento no existe']);
    }

    // solo las calificaciones de ese evento
    $calificaciones = array_filter(leerArchivo(ARCHIVO_CALIFICACIONES), function ($c) use ($eventoId) {
        return $c['evento_id'] === $eventoId;
    });

    $total = count($calificaciones);
    $suma = array_sum(array_column($calificaciones, 'puntuacion'));
    $promedio = $total > 0 ? round($suma / $total, 2) : 0;

    // los comentarios, sin incluir los que se dejaron vacíos
    $comentarios = [];
    foreach ($calificaciones as $calificacion) {
        if ($calificacion['comentario'] === '') {
            continue;
        }
        $comentarios[] = [
            'puntuacion' => $calificacion['puntuacion'],
            'comentario' => $calificacion['comentario'],
            'fecha_calificacion' => $calificacion['fecha_calificacion']
        ];
    }

    responder(200, [
        'evento_id' => $eventoId,
        'nombre' => $eventosPorId[$eventoId]['nombre'],
        'promedio' => $promedio,
        'total_calificaciones' => $total,
        'comentarios' => $comentarios
    ]);
}

// ---------- según el método HTTP ----------
switch ($_SERVER['REQUEST_METHOD']) {
    case 'GET':
        verCalificaciones();
        break;
    case 'POST':
        calificar();
        break;
    default:
        responder(405, ['error' => 'Método no permitido']);
}
