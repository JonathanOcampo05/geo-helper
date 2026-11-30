// app.js - Lógica de interfaz, flujo de pre-permiso y consumo de geo-helper.js

let ultimaUbicacion = null;

const btnAdjuntarUbicacion = document.getElementById('btnAdjuntarUbicacion');
const tarjetaPrePermiso = document.getElementById('tarjetaPrePermiso');
const btnConfirmarUbicacion = document.getElementById('btnConfirmarUbicacion');
const btnCancelarPrePermiso = document.getElementById('btnCancelarPrePermiso');
const panelFallbackManual = document.getElementById('panelFallbackManual');
const guiaReactivarPermiso = document.getElementById('guiaReactivarPermiso');
const estadoCargaEl = document.getElementById('estadoCarga');
const mensajeErrorEl = document.getElementById('mensajeError');
const indicadorSenalEl = document.getElementById('indicadorSenal');
const resultadoCoordenadasEl = document.getElementById('resultadoCoordenadas');
const formReporteEl = document.getElementById('formReporte');
const salidaPaqueteEl = document.getElementById('salidaPaquete');

function mostrarCargando(texto) {
  estadoCargaEl.textContent = texto || '';
}

function mostrarMensajeError(mensaje) {
  mensajeErrorEl.textContent = mensaje || '';
}

function habilitarSelectorManualZona(mostrarGuiaPermiso) {
  panelFallbackManual.classList.remove('oculto');
  if (guiaReactivarPermiso) {
    guiaReactivarPermiso.classList.toggle('oculto', !mostrarGuiaPermiso);
  }
}

function obtenerEtiquetaCalidadSenal(precisionMetros) {
  if (precisionMetros < 30) {
    return 'Precisión GPS Alta';
  }
  return 'Ubicación Aproximada (Wi-Fi / IP)';
}

function renderizarResultadoUbicacion(ubicacion) {
  ultimaUbicacion = ubicacion;
  const etiqueta = obtenerEtiquetaCalidadSenal(ubicacion.precisionMetros);

  indicadorSenalEl.textContent =
    'Precisión: ' + ubicacion.precisionMetros + ' m — ' + etiqueta;
  indicadorSenalEl.className =
    'senal ' + (ubicacion.precisionMetros < 30 ? 'senal-alta' : 'senal-aproximada');

  resultadoCoordenadasEl.textContent = JSON.stringify(ubicacion, null, 2);
  panelFallbackManual.classList.add('oculto');
  tarjetaPrePermiso.classList.add('oculto');
}

function ejecutarLecturaUbicacion(opcionesGeo) {
  mostrarMensajeError('');
  mostrarCargando('Obteniendo coordenadas...');
  btnAdjuntarUbicacion.disabled = true;
  if (btnConfirmarUbicacion) {
    btnConfirmarUbicacion.disabled = true;
  }

  return obtenerUbicacionActual(opcionesGeo || { enableHighAccuracy: true, timeout: 7000 })
    .then((ubicacion) => {
      mostrarCargando('');
      renderizarResultadoUbicacion(ubicacion);
      return ubicacion;
    })
    .catch((error) => {
      console.warn('[Geo] Fallback activado:', error.message);
      mostrarCargando('');
      mostrarMensajeError(error.message);
      habilitarSelectorManualZona(true);
      return null;
    })
    .finally(() => {
      btnAdjuntarUbicacion.disabled = false;
      if (btnConfirmarUbicacion) {
        btnConfirmarUbicacion.disabled = false;
      }
    });
}

// Ejemplo de uso 1: Adjuntar coordenadas al enviar un reporte técnico
function enviarReporteConUbicacion(datosFormulario) {
  mostrarCargando('Obteniendo coordenadas...');

  return obtenerUbicacionActual({ enableHighAccuracy: true, timeout: 7000 })
    .then((ubicacion) => {
      const paqueteCompleto = Object.assign({}, datosFormulario, {
        coordenadas: ubicacion
      });
      console.log('Paquete listo para enviar o encolar en IndexedDB:', paqueteCompleto);
      renderizarResultadoUbicacion(ubicacion);
      return paqueteCompleto;
    })
    .catch((error) => {
      console.warn('[Geo] Fallback activado:', error.message);
      mostrarMensajeError(error.message);
      habilitarSelectorManualZona(false); // Plan B sin bloquear al usuario
      const paqueteConZona = Object.assign({}, datosFormulario, {
        zonaManual: document.getElementById('zonaManual').value
      });
      return paqueteConZona;
    })
    .finally(() => {
      mostrarCargando('');
    });
}

// Ejemplo de uso 2: Lectura rápida de baja precisión para filtrar sucursales cercanas
function buscarSucursalesCercanas() {
  return obtenerUbicacionActual({ enableHighAccuracy: false, maximumAge: 60000 })
    .then((ubicacion) => {
      console.log(`Filtrando sucursales cerca de ${ubicacion.latitud}, ${ubicacion.longitud}`);
      renderizarResultadoUbicacion(ubicacion);
      return ubicacion;
    });
}

// Flujo de Pre-Permiso al pulsar "Adjuntar mi ubicación"
btnAdjuntarUbicacion.addEventListener('click', () => {
  mostrarMensajeError('');

  consultarEstadoPermisoGeo().then((estado) => {
    if (estado === 'granted') {
      tarjetaPrePermiso.classList.add('oculto');
      ejecutarLecturaUbicacion({ enableHighAccuracy: true, timeout: 7000 });
    } else if (estado === 'prompt') {
      tarjetaPrePermiso.classList.remove('oculto');
    } else if (estado === 'denied') {
      tarjetaPrePermiso.classList.add('oculto');
      habilitarSelectorManualZona(true);
      mostrarMensajeError('El permiso de ubicación está bloqueado en el navegador.');
    }
  });
});

// Botón de confirmación dentro de la tarjeta informativa ("prompt")
btnConfirmarUbicacion.addEventListener('click', () => {
  ejecutarLecturaUbicacion({ enableHighAccuracy: true, timeout: 7000 });
});

btnCancelarPrePermiso.addEventListener('click', () => {
  tarjetaPrePermiso.classList.add('oculto');
  habilitarSelectorManualZona(false);
});

formReporteEl.addEventListener('submit', (evento) => {
  evento.preventDefault();
  const descripcionInput = document.getElementById('descripcion');
  const datosFormulario = {
    descripcion: descripcionInput.value.trim(),
    fecha: new Date().toISOString()
  };

  enviarReporteConUbicacion(datosFormulario).then((paquete) => {
    salidaPaqueteEl.textContent = JSON.stringify(paquete, null, 2);
  });
});