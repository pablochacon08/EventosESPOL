// eventos.js - frontend de eventos (Pablo Chacón)
// catálogo de eventos con filtro por categoría y formulario para crear un evento

const API_EVENTOS = '../backend/api/eventos.php';
const CATEGORIAS = ['Charla', 'Taller', 'Feria', 'Competencia', 'Club'];

// convierte "2026-12-15" en "15 dic 2026"
function formatearFecha(fecha) {
    const [anio, mes, dia] = fecha.split('-').map(Number);
    const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    return `${dia} ${meses[mes - 1]} ${anio}`;
}

// fecha de hoy en formato AAAA-MM-DD (hora local)
function fechaHoy() {
    const hoy = new Date();
    const mes = String(hoy.getMonth() + 1).padStart(2, '0');
    const dia = String(hoy.getDate()).padStart(2, '0');
    return `${hoy.getFullYear()}-${mes}-${dia}`;
}

// crea un elemento con clase y texto (textContent evita que se inyecte HTML)
function crearElemento(etiqueta, clase, texto) {
    const el = document.createElement(etiqueta);
    if (clase) el.className = clase;
    if (texto !== undefined) el.textContent = texto;
    return el;
}

// =================== CATÁLOGO DE EVENTOS ===================

function iniciarCatalogo() {
    const filtro = document.getElementById('filtroCategoria');
    filtro.addEventListener('change', () => cargarEventos(filtro.value));
    cargarEventos('');
}

// pide los eventos al backend, con o sin categoría
async function cargarEventos(categoria) {
    const lista = document.getElementById('listaEventos');
    const contador = document.getElementById('contador');
    lista.innerHTML = '';
    ocultarMensaje();
    contador.textContent = 'Cargando eventos...';

    let url = API_EVENTOS;
    if (categoria) {
        url += '?categoria=' + encodeURIComponent(categoria);
    }

    try {
        const respuesta = await fetch(url);
        const datos = await respuesta.json();

        if (!respuesta.ok) {
            mostrarMensaje('alert-danger', datos.error || 'No se pudieron cargar los eventos.');
            contador.textContent = '';
            return;
        }

        contador.textContent = datos.total === 1 ? '1 evento encontrado' : `${datos.total} eventos encontrados`;

        if (datos.total === 0) {
            const texto = categoria
                ? `No hay eventos próximos en la categoría "${categoria}".`
                : 'Todavía no hay eventos próximos. ¡Crea el primero!';
            mostrarMensaje('alert-secondary', texto);
            return;
        }

        datos.eventos.forEach(evento => lista.appendChild(crearTarjeta(evento)));
    } catch (error) {
        contador.textContent = '';
        mostrarMensaje('alert-danger', 'No se pudo conectar con el servidor. Verifica que el backend esté corriendo.');
    }
}

// arma la tarjeta de un evento
function crearTarjeta(evento) {
    const sinCupos = evento.cupos_disponibles <= 0;

    const columna = crearElemento('div', 'col-sm-6 col-lg-4');
    const tarjeta = crearElemento('div', 'card h-100 tarjeta-evento' + (sinCupos ? ' sin-cupos' : ''));
    const cuerpo = crearElemento('div', 'card-body d-flex flex-column');

    // etiquetas: categoría y "Sin cupos"
    const etiquetas = crearElemento('div', 'mb-2 d-flex gap-2');
    etiquetas.appendChild(crearElemento('span', 'badge text-bg-light border', evento.categoria));
    if (sinCupos) {
        etiquetas.appendChild(crearElemento('span', 'badge text-bg-danger', 'Sin cupos'));
    }

    cuerpo.appendChild(etiquetas);
    cuerpo.appendChild(crearElemento('h2', 'card-title h5', evento.nombre));
    cuerpo.appendChild(crearElemento('p', 'dato', `📅 ${formatearFecha(evento.fecha)} · ${evento.hora}`));
    cuerpo.appendChild(crearElemento('p', 'dato', `📍 ${evento.lugar}`));
    cuerpo.appendChild(crearElemento('p', 'dato mb-3', `👥 ${evento.cupos_disponibles} de ${evento.cupos} cupos disponibles`));

    // botón para ir al detalle (pantalla de Danna)
    const boton = crearElemento('a', 'btn btn-outline-primary btn-sm mt-auto', 'Ver detalle');
    boton.href = 'detalle-evento.html?id=' + evento.id;
    cuerpo.appendChild(boton);

    tarjeta.appendChild(cuerpo);
    columna.appendChild(tarjeta);
    return columna;
}

function mostrarMensaje(tipo, texto) {
    const mensaje = document.getElementById('mensaje');
    mensaje.className = 'alert ' + tipo;
    mensaje.textContent = texto;
}

function ocultarMensaje() {
    document.getElementById('mensaje').className = 'alert d-none';
}

// =================== FORMULARIO CREAR EVENTO ===================

function iniciarFormulario() {
    const form = document.getElementById('formEvento');
    document.getElementById('fecha').min = fechaHoy();
    form.addEventListener('submit', enviarEvento);
}

// lee los campos del formulario
function leerFormulario() {
    return {
        nombre: document.getElementById('nombre').value.trim(),
        descripcion: document.getElementById('descripcion').value.trim(),
        fecha: document.getElementById('fecha').value,
        hora: document.getElementById('hora').value,
        lugar: document.getElementById('lugar').value.trim(),
        categoria: document.getElementById('categoria').value,
        cupos: document.getElementById('cupos').value.trim()
    };
}

// mismas reglas que el backend, para avisar antes de enviar
function validarEvento(evento) {
    const errores = [];
    const nombresCampos = {
        nombre: 'nombre', descripcion: 'descripción', fecha: 'fecha',
        hora: 'hora', lugar: 'lugar', categoria: 'categoría', cupos: 'número de cupos'
    };

    for (const campo in nombresCampos) {
        if (evento[campo] === '') {
            errores.push(`El campo "${nombresCampos[campo]}" es obligatorio`);
        }
    }
    if (errores.length > 0) return errores;

    if (evento.fecha < fechaHoy()) {
        errores.push('La fecha del evento no puede ser anterior a hoy');
    }
    if (!CATEGORIAS.includes(evento.categoria)) {
        errores.push('Selecciona una categoría válida');
    }
    const cupos = Number(evento.cupos);
    if (!Number.isInteger(cupos) || cupos < 1) {
        errores.push('El número de cupos debe ser un entero mayor que 0');
    }
    if (evento.nombre.length > 100) {
        errores.push('El nombre no puede tener más de 100 caracteres');
    }
    return errores;
}

async function enviarEvento(e) {
    e.preventDefault();
    const evento = leerFormulario();

    const errores = validarEvento(evento);
    if (errores.length > 0) {
        mostrarErrores(errores);
        return;
    }

    const boton = document.getElementById('btnGuardar');
    boton.disabled = true;
    boton.textContent = 'Guardando...';

    try {
        const respuesta = await fetch(API_EVENTOS, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...evento, cupos: Number(evento.cupos) })
        });
        const datos = await respuesta.json();

        if (respuesta.ok) {
            mostrarExito(datos.evento);
            document.getElementById('formEvento').reset();
        } else {
            // errores que devuelve el backend
            mostrarErrores(datos.detalles || [datos.error || 'No se pudo crear el evento']);
        }
    } catch (error) {
        mostrarErrores(['No se pudo conectar con el servidor. Verifica que el backend esté corriendo.']);
    } finally {
        boton.disabled = false;
        boton.textContent = 'Crear evento';
    }
}

function mostrarErrores(errores) {
    const caja = document.getElementById('mensajes');
    caja.className = 'caja-mensajes mb-3 border-danger text-danger';
    caja.innerHTML = '';
    caja.appendChild(crearElemento('strong', '', 'Revisa los siguientes datos:'));
    const lista = crearElemento('ul', 'mb-0 mt-1');
    errores.forEach(error => lista.appendChild(crearElemento('li', '', error)));
    caja.appendChild(lista);
}

function mostrarExito(evento) {
    const caja = document.getElementById('mensajes');
    caja.className = 'caja-mensajes mb-3 border-success text-success';
    caja.innerHTML = '';
    caja.appendChild(crearElemento('strong', '', `✔ Evento "${evento.nombre}" creado correctamente. `));
    const enlace = crearElemento('a', '', 'Ver en el catálogo');
    enlace.href = 'index.html';
    caja.appendChild(enlace);
}