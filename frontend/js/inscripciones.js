// inscripciones.js - frontend de inscripciones (Danna Ayala)
// detalle del evento con inscripción y pantalla "Mis inscripciones"

const API_INSCRIPCIONES = '../backend/api/inscripciones.php';
const API_EVENTOS_DETALLE = '../backend/api/eventos.php';
const DOMINIO_ESPOL = '@espol.edu.ec';
const CLAVE_CORREO = 'correoEspol'; // para recordar el correo entre pantallas

// convierte "2026-12-15" en "15 dic 2026"
function fechaLegible(fecha) {
    const [anio, mes, dia] = fecha.split('-').map(Number);
    const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    return `${dia} ${meses[mes - 1]} ${anio}`;
}

// crea un elemento con clase y texto (textContent evita que se inyecte HTML)
function nuevoElemento(etiqueta, clase, texto) {
    const el = document.createElement(etiqueta);
    if (clase) el.className = clase;
    if (texto !== undefined) el.textContent = texto;
    return el;
}

// mismas reglas que el backend, para avisar antes de enviar
function validarCorreo(correo) {
    if (correo === '') {
        return 'Ingresa tu correo institucional';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo) || !correo.endsWith(DOMINIO_ESPOL)) {
        return `El correo debe ser institucional (${DOMINIO_ESPOL})`;
    }
    return null;
}

// guarda y recupera el correo (si el navegador no lo permite, simplemente no se recuerda)
function recordarCorreo(correo) {
    try { localStorage.setItem(CLAVE_CORREO, correo); } catch (e) { /* sin almacenamiento */ }
}

function correoGuardado() {
    try { return localStorage.getItem(CLAVE_CORREO) || ''; } catch (e) { return ''; }
}

// muestra un mensaje en la caja indicada (tipo: 'exito', 'error' o 'info')
function mostrarAviso(idCaja, tipo, titulo, detalle) {
    const caja = document.getElementById(idCaja);
    const colores = {
        exito: 'border-success text-success',
        error: 'border-danger text-danger',
        info: 'border-secondary text-muted'
    };
    const color = colores[tipo] || colores.info;
    caja.className = 'caja-mensajes mb-3 ' + color;
    caja.innerHTML = '';
    caja.appendChild(nuevoElemento('strong', '', titulo));
    if (detalle) {
        caja.appendChild(document.createTextNode(' '));
        caja.appendChild(detalle);
    }
}

function ocultarAviso(idCaja) {
    document.getElementById(idCaja).className = 'caja-mensajes mb-3 d-none';
}

// =================== DETALLE DEL EVENTO E INSCRIPCIÓN ===================

let eventoActual = null;

function iniciarDetalle() {
    const id = Number(new URLSearchParams(window.location.search).get('id'));
    document.getElementById('correo').value = correoGuardado();
    document.getElementById('formInscripcion').addEventListener('submit', enviarInscripcion);

    if (!Number.isInteger(id) || id < 1) {
        mostrarErrorDetalle('No se indicó un evento válido. Vuelve al catálogo y elige uno.');
        return;
    }
    cargarDetalle(id);
}

// pide los eventos al backend y busca el que tiene el id de la URL
async function cargarDetalle(id) {
    try {
        const respuesta = await fetch(API_EVENTOS_DETALLE);
        const datos = await respuesta.json();

        if (!respuesta.ok) {
            mostrarErrorDetalle(datos.error || 'No se pudo cargar el evento.');
            return;
        }

        eventoActual = datos.eventos.find(evento => evento.id === id);
        if (!eventoActual) {
            mostrarErrorDetalle('El evento no existe o ya pasó.');
            return;
        }

        pintarDetalle(eventoActual);
    } catch (error) {
        mostrarErrorDetalle('No se pudo conectar con el servidor. Verifica que el backend esté corriendo.');
    }
}

function pintarDetalle(evento) {
    document.title = `${evento.nombre} | EventosESPOL`;
    document.getElementById('cargando').classList.add('d-none');
    document.getElementById('contenidoDetalle').classList.remove('d-none');

    document.getElementById('categoria').textContent = evento.categoria;
    document.getElementById('nombreEvento').textContent = evento.nombre;
    document.getElementById('descripcion').textContent = evento.descripcion;
    document.getElementById('fechaHora').textContent = `📅 ${fechaLegible(evento.fecha)} · ${evento.hora}`;
    document.getElementById('lugar').textContent = `📍 ${evento.lugar}`;
    document.getElementById('btnCalificar').href = 'calificar.html?id=' + evento.id;
    actualizarCupos(evento.cupos_disponibles, evento.cupos);
}

// muestra los cupos y bloquea la inscripción si ya no quedan
function actualizarCupos(disponibles, total) {
    const sinCupos = disponibles <= 0;
    document.getElementById('cupos').textContent = `👥 ${disponibles} de ${total} cupos disponibles`;
    document.getElementById('etiquetaSinCupos').classList.toggle('d-none', !sinCupos);
    document.getElementById('btnInscribirme').disabled = sinCupos;
    document.getElementById('avisoSinCupos').classList.toggle('d-none', !sinCupos);
}

function mostrarErrorDetalle(texto) {
    const cargando = document.getElementById('cargando');
    cargando.className = 'alert alert-danger';
    cargando.textContent = texto;
}

async function enviarInscripcion(e) {
    e.preventDefault();
    if (!eventoActual) return;

    const correo = document.getElementById('correo').value.trim().toLowerCase();
    const error = validarCorreo(correo);
    if (error) {
        mostrarAviso('mensajes', 'error', error);
        return;
    }

    const boton = document.getElementById('btnInscribirme');
    boton.disabled = true;
    boton.textContent = 'Inscribiendo...';

    try {
        const respuesta = await fetch(API_INSCRIPCIONES, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ evento_id: eventoActual.id, correo: correo })
        });
        const datos = await respuesta.json();

        if (respuesta.ok) {
            recordarCorreo(correo);
            eventoActual.cupos_disponibles = datos.cupos_disponibles;
            const enlace = nuevoElemento('a', '', 'Ver mis inscripciones');
            enlace.href = 'mis-inscripciones.html?correo=' + encodeURIComponent(correo);
            mostrarAviso('mensajes', 'exito', `✔ Te inscribiste en "${eventoActual.nombre}".`, enlace);
        } else {
            // errores que devuelve el backend (ya inscrito, sin cupos, etc.)
            mostrarAviso('mensajes', 'error', datos.error || 'No se pudo registrar la inscripción.');
        }
    } catch (error) {
        mostrarAviso('mensajes', 'error', 'No se pudo conectar con el servidor. Verifica que el backend esté corriendo.');
    } finally {
        boton.textContent = 'Inscribirme';
        actualizarCupos(eventoActual.cupos_disponibles, eventoActual.cupos);
    }
}

// =================== MIS INSCRIPCIONES ===================

function iniciarMisInscripciones() {
    const campo = document.getElementById('correo');
    document.getElementById('formConsulta').addEventListener('submit', e => {
        e.preventDefault();
        consultarInscripciones(campo.value.trim().toLowerCase());
    });

    // si llega con ?correo=... (desde el detalle) o hay un correo guardado, consulta de una vez
    const correoUrl = new URLSearchParams(window.location.search).get('correo');
    const correo = (correoUrl || correoGuardado()).trim().toLowerCase();
    if (correo) {
        campo.value = correo;
        consultarInscripciones(correo);
    }
}

async function consultarInscripciones(correo) {
    const tabla = document.getElementById('tablaInscripciones');
    tabla.classList.add('d-none');
    ocultarAviso('mensajes');

    const error = validarCorreo(correo);
    if (error) {
        mostrarAviso('mensajes', 'error', error);
        return;
    }

    try {
        const respuesta = await fetch(API_INSCRIPCIONES + '?correo=' + encodeURIComponent(correo));
        const datos = await respuesta.json();

        if (!respuesta.ok) {
            mostrarAviso('mensajes', 'error', datos.error || 'No se pudieron consultar las inscripciones.');
            return;
        }

        recordarCorreo(correo);

        if (datos.total === 0) {
            const enlace = nuevoElemento('a', '', 'Ver eventos disponibles');
            enlace.href = 'index.html';
            mostrarAviso('mensajes', 'info', `${correo} no tiene inscripciones todavía.`, enlace);
            return;
        }

        pintarTabla(datos);
    } catch (error) {
        mostrarAviso('mensajes', 'error', 'No se pudo conectar con el servidor. Verifica que el backend esté corriendo.');
    }
}

function pintarTabla(datos) {
    const cuerpo = document.getElementById('filasInscripciones');
    cuerpo.innerHTML = '';

    datos.inscripciones.forEach(inscripcion => {
        const fila = document.createElement('tr');
        fila.appendChild(nuevoElemento('td', 'fw-semibold', inscripcion.nombre));
        fila.appendChild(nuevoElemento('td', '', fechaLegible(inscripcion.fecha)));
        fila.appendChild(nuevoElemento('td', '', inscripcion.hora));
        fila.appendChild(nuevoElemento('td', '', inscripcion.lugar));

        const celda = document.createElement('td');
        const enlace = nuevoElemento('a', 'btn btn-outline-primary btn-sm', 'Ver detalle');
        enlace.href = 'detalle-evento.html?id=' + inscripcion.evento_id;
        celda.appendChild(enlace);
        fila.appendChild(celda);

        cuerpo.appendChild(fila);
    });

    const texto = datos.total === 1 ? '1 evento inscrito' : `${datos.total} eventos inscritos`;
    document.getElementById('resumen').textContent = `${texto} con ${datos.correo}`;
    document.getElementById('tablaInscripciones').classList.remove('d-none');
}