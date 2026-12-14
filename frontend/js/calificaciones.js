// calificaciones.js - frontend de calificaciones (Jack Vera)
// pantalla para calificar un evento y ver su promedio, total y comentarios

const API_CALIFICACIONES = '../backend/api/calificaciones.php';
const DOMINIO_ESPOL = '@espol.edu.ec';
const CLAVE_CORREO = 'correoEspol'; // la misma clave que usa inscripciones.js para recordar el correo

let idEvento = null;

// convierte "2026-12-15 10:30:00" en "15 dic 2026"
function fechaCorta(fechaHora) {
    const [anio, mes, dia] = fechaHora.split(' ')[0].split('-').map(Number);
    const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    return `${dia} ${meses[mes - 1]} ${anio}`;
}

// crea un elemento con clase y texto (textContent evita que se inyecte HTML)
function elemento(etiqueta, clase, texto) {
    const el = document.createElement(etiqueta);
    if (clase) el.className = clase;
    if (texto !== undefined) el.textContent = texto;
    return el;
}

// devuelve las estrellas de una puntuación, por ejemplo 4 -> "★★★★☆"
function estrellas(puntuacion) {
    const llenas = Math.round(puntuacion);
    return '★'.repeat(llenas) + '☆'.repeat(5 - llenas);
}

// recupera y guarda el correo (si el navegador no lo permite, simplemente no se recuerda)
function correoRecordado() {
    try { return localStorage.getItem(CLAVE_CORREO) || ''; } catch (e) { return ''; }
}

function guardarCorreo(correo) {
    try { localStorage.setItem(CLAVE_CORREO, correo); } catch (e) { /* sin almacenamiento */ }
}

// mismas reglas que el backend, para avisar antes de enviar
function validarCalificacion(correo, puntuacion, comentario) {
    const errores = [];
    if (correo === '') {
        errores.push('Ingresa tu correo institucional');
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo) || !correo.endsWith(DOMINIO_ESPOL)) {
        errores.push(`El correo debe ser institucional (${DOMINIO_ESPOL})`);
    }
    if (!/^[1-5]$/.test(puntuacion)) {
        errores.push('Elige una puntuación del 1 al 5');
    }
    if (comentario.length > 300) {
        errores.push('El comentario no puede tener más de 300 caracteres');
    }
    return errores;
}

// muestra un mensaje en la caja (tipo: 'exito' o 'error') con una lista opcional de detalles
function mostrarMensaje(tipo, titulo, detalles) {
    const caja = document.getElementById('mensajes');
    const color = tipo === 'exito' ? 'border-success text-success' : 'border-danger text-danger';
    caja.className = 'caja-mensajes mb-3 ' + color;
    caja.innerHTML = '';
    caja.appendChild(elemento('strong', '', titulo));

    if (detalles && detalles.length > 0) {
        const lista = elemento('ul', 'mb-0 mt-1 ps-3');
        detalles.forEach(detalle => lista.appendChild(elemento('li', '', detalle)));
        caja.appendChild(lista);
    }
}

// =================== CALIFICAR Y VER CALIFICACIONES ===================

function iniciarCalificar() {
    idEvento = Number(new URLSearchParams(window.location.search).get('id'));
    document.getElementById('correo').value = correoRecordado();
    document.getElementById('formCalificacion').addEventListener('submit', enviarCalificacion);

    // contador de caracteres del comentario
    const comentario = document.getElementById('comentario');
    comentario.addEventListener('input', () => {
        document.getElementById('contadorComentario').textContent = `${comentario.value.length}/300`;
    });

    if (!Number.isInteger(idEvento) || idEvento < 1) {
        mostrarErrorCarga('No se indicó un evento válido. Vuelve al catálogo y elige uno.');
        return;
    }

    document.getElementById('enlaceVolver').href = 'detalle-evento.html?id=' + idEvento;
    cargarCalificaciones();
}

// pide al backend el promedio, el total y los comentarios del evento
async function cargarCalificaciones() {
    try {
        const respuesta = await fetch(API_CALIFICACIONES + '?evento_id=' + idEvento);
        const datos = await respuesta.json();

        if (!respuesta.ok) {
            mostrarErrorCarga(datos.error || 'No se pudieron cargar las calificaciones.');
            return;
        }

        pintarCalificaciones(datos);
    } catch (error) {
        mostrarErrorCarga('No se pudo conectar con el servidor. Verifica que el backend esté corriendo.');
    }
}

function pintarCalificaciones(datos) {
    document.title = `Calificar ${datos.nombre} | EventosESPOL`;
    document.getElementById('cargando').classList.add('d-none');
    document.getElementById('contenidoCalificar').classList.remove('d-none');

    document.getElementById('nombreEvento').textContent = datos.nombre;
    document.getElementById('promedio').textContent = Number(datos.promedio).toFixed(2);
    document.getElementById('estrellasPromedio').textContent = estrellas(datos.promedio);

    const total = datos.total_calificaciones;
    document.getElementById('totalCalificaciones').textContent =
        total === 1 ? '1 calificación' : `${total} calificaciones`;

    // lista de comentarios
    const lista = document.getElementById('listaComentarios');
    lista.innerHTML = '';
    document.getElementById('sinComentarios').classList.toggle('d-none', datos.comentarios.length > 0);

    datos.comentarios.forEach(c => {
        const item = elemento('li', 'comentario-calificacion');
        const cabecera = elemento('div', 'd-flex justify-content-between small');
        cabecera.appendChild(elemento('span', 'estrellas', estrellas(c.puntuacion)));
        cabecera.appendChild(elemento('span', 'text-muted', fechaCorta(c.fecha_calificacion)));
        item.appendChild(cabecera);
        item.appendChild(elemento('p', 'mb-0', c.comentario));
        lista.appendChild(item);
    });
}

function mostrarErrorCarga(texto) {
    const cargando = document.getElementById('cargando');
    cargando.className = 'alert alert-danger mt-3';
    cargando.textContent = texto;
}

async function enviarCalificacion(e) {
    e.preventDefault();

    const correo = document.getElementById('correo').value.trim().toLowerCase();
    const puntuacion = document.getElementById('puntuacion').value;
    const comentario = document.getElementById('comentario').value.trim();

    const errores = validarCalificacion(correo, puntuacion, comentario);
    if (errores.length > 0) {
        mostrarMensaje('error', 'Revisa los datos:', errores);
        return;
    }

    const boton = document.getElementById('btnCalificar');
    boton.disabled = true;
    boton.textContent = 'Enviando...';

    try {
        const respuesta = await fetch(API_CALIFICACIONES, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                evento_id: idEvento,
                correo: correo,
                puntuacion: Number(puntuacion),
                comentario: comentario
            })
        });
        const datos = await respuesta.json();

        if (respuesta.ok) {
            guardarCorreo(correo);
            mostrarMensaje('exito', `✔ Gracias, tu calificación de ${puntuacion} ${puntuacion === '1' ? 'estrella' : 'estrellas'} fue registrada.`);
            document.getElementById('puntuacion').value = '';
            document.getElementById('comentario').value = '';
            document.getElementById('contadorComentario').textContent = '0/300';
            cargarCalificaciones(); // actualiza el promedio y los comentarios
        } else {
            // errores que devuelve el backend (no inscrito, ya calificó, etc.)
            mostrarMensaje('error', datos.error || 'No se pudo registrar la calificación.', datos.detalles);
        }
    } catch (error) {
        mostrarMensaje('error', 'No se pudo conectar con el servidor. Verifica que el backend esté corriendo.');
    } finally {
        boton.disabled = false;
        boton.textContent = 'Enviar calificación';
    }
}
