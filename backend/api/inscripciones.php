<?php
// inscripciones.php - API de inscripciones (Danna Ayala)
// POST /api/inscripciones.php                      -> inscribe a un estudiante en un evento (JSON en el body)
// GET  /api/inscripciones.php?correo=x@espol.edu.ec -> lista los eventos en los que está inscrito el estudiante

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// el navegador manda OPTIONS antes del POST cuando el frontend está en otro puerto
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

define('ARCHIVO_INSCRIPCIONES', __DIR__ . '/../data/inscripciones.json');
define('ARCHIVO_EVENTOS', __DIR__ . '/../data/eventos.json');
define('DOMINIO_ESPOL', '@espol.edu.ec');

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

// valida que el correo tenga formato correcto y sea institucional
function esCorreoEspol($correo) {
    return filter_var($correo, FILTER_VALIDATE_EMAIL) !== false
        && str_ends_with($correo, DOMINIO_ESPOL);
}

// ---------- ESCRITURA: inscribirse a un evento ----------
function inscribirse() {
    $datos = json_decode(file_get_contents('php://input'), true);
    if (!is_array($datos)) {
        responder(400, ['error' => 'El cuerpo de la petición debe ser un JSON válido']);
    }

    // campos obligatorios
    $errores = [];
    foreach (['evento_id', 'correo'] as $campo) {
        if (!isset($datos[$campo]) || trim((string) $datos[$campo]) === '') {
            $errores[] = "El campo '$campo' es obligatorio";
        }
    }
    if (!empty($errores)) {
        responder(400, ['error' => 'Datos inválidos', 'detalles' => $errores]);
    }

    $eventoId = filter_var($datos['evento_id'], FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    $correo = strtolower(trim($datos['correo']));

    if ($eventoId === false) {
        responder(400, ['error' => 'El evento_id debe ser un entero mayor que 0']);
    }
    if (!esCorreoEspol($correo)) {
        responder(400, ['error' => 'El correo debe ser institucional (' . DOMINIO_ESPOL . ')']);
    }

    $eventos = leerArchivo(ARCHIVO_EVENTOS);
    $inscripciones = leerArchivo(ARCHIVO_INSCRIPCIONES);

    // el evento debe existir
    $posicion = array_search($eventoId, array_column($eventos, 'id'));
    if ($posicion === false) {
        responder(400, ['error' => 'El evento no existe']);
    }

    // no puede inscribirse dos veces en el mismo evento
    foreach ($inscripciones as $inscripcion) {
        if ($inscripcion['evento_id'] === $eventoId && $inscripcion['correo'] === $correo) {
            responder(400, ['error' => 'El estudiante ya está inscrito en este evento']);
        }
    }

    // debe haber cupos disponibles
    if ((int) $eventos[$posicion]['cupos_disponibles'] <= 0) {
        responder(400, ['error' => 'No hay cupos disponibles para este evento']);
    }

    // el id es el mayor que exista + 1
    $ids = array_column($inscripciones, 'id');
    $nuevoId = empty($ids) ? 1 : max($ids) + 1;

    $inscripcion = [
        'id' => $nuevoId,
        'evento_id' => $eventoId,
        'correo' => $correo,
        'fecha_inscripcion' => date('Y-m-d H:i:s')
    ];
    $inscripciones[] = $inscripcion;

    // resta 1 cupo al evento
    $eventos[$posicion]['cupos_disponibles'] = (int) $eventos[$posicion]['cupos_disponibles'] - 1;

    if (!guardarArchivo(ARCHIVO_INSCRIPCIONES, $inscripciones) || !guardarArchivo(ARCHIVO_EVENTOS, $eventos)) {
        responder(500, ['error' => 'No se pudo guardar la inscripción']);
    }

    responder(201, [
        'mensaje' => 'Inscripción registrada correctamente',
        'inscripcion' => $inscripcion,
        'cupos_disponibles' => $eventos[$posicion]['cupos_disponibles']
    ]);
}

// ---------- LECTURA: ver mis inscripciones ----------
function verMisInscripciones() {
    $correo = isset($_GET['correo']) ? strtolower(trim($_GET['correo'])) : '';

    if ($correo === '') {
        responder(400, ['error' => "El parámetro 'correo' es obligatorio"]);
    }
    if (!esCorreoEspol($correo)) {
        responder(400, ['error' => 'El correo debe ser institucional (' . DOMINIO_ESPOL . ')']);
    }

    $eventos = leerArchivo(ARCHIVO_EVENTOS);
    $inscripciones = leerArchivo(ARCHIVO_INSCRIPCIONES);

    // eventos indexados por id para buscarlos rápido
    $eventosPorId = array_column($eventos, null, 'id');

    $resultado = [];
    foreach ($inscripciones as $inscripcion) {
        if ($inscripcion['correo'] !== $correo || !isset($eventosPorId[$inscripcion['evento_id']])) {
            continue;
        }
        $evento = $eventosPorId[$inscripcion['evento_id']];
        $resultado[] = [
            'inscripcion_id' => $inscripcion['id'],
            'evento_id' => $evento['id'],
            'nombre' => $evento['nombre'],
            'fecha' => $evento['fecha'],
            'hora' => $evento['hora'],
            'lugar' => $evento['lugar'],
            'fecha_inscripcion' => $inscripcion['fecha_inscripcion']
        ];
    }

    // ordenadas por fecha del evento, del más cercano al más lejano
    usort($resultado, function ($a, $b) {
        return strcmp($a['fecha'] . ' ' . $a['hora'], $b['fecha'] . ' ' . $b['hora']);
    });

    responder(200, [
        'correo' => $correo,
        'total' => count($resultado),
        'inscripciones' => $resultado
    ]);
}

// ---------- según el método HTTP ----------
switch ($_SERVER['REQUEST_METHOD']) {
    case 'GET':
        verMisInscripciones();
        break;
    case 'POST':
        inscribirse();
        break;
    default:
        responder(405, ['error' => 'Método no permitido']);
}
