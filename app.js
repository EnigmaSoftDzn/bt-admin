// ============================================
// Registro del Service Worker
// ============================================
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .then((registration) => {
        console.log('✅ SW registrado', registration);

        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          if (!newWorker) return;

          newWorker.addEventListener('statechange', () => {
            if (
              newWorker.state === 'activated' &&
              navigator.serviceWorker.controller
            ) {
              console.log('🔄 SW nuevo activado');
            }
          });
        });
      })
      .catch((err) => console.error('❌ Error SW:', err));
  });

  // Escuchar mensaje del SW (para recargar tras update)
  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SW_UPDATED') {
      if (sessionStorage.getItem('sw_reloaded') === '1') return;
      sessionStorage.setItem('sw_reloaded', '1');
      console.log('🔄 Recargando por actualización de SW...');
      window.location.reload();
    }
  });
}

// ============================================
// Navegación entre páginas
// ============================================
document.addEventListener('click', (e) => {

  // Card "Inventario" (index.html)
  if (e.target.closest('#card-inventario')) {
    window.location.href = './inventario.html';
    return;
  }

  // Card "Ventas" (index.html)
  if (e.target.closest('#card-ventas')) {
    window.location.href = './ventas.html';
    return;
  }

  // Card "Pantallas" (inventario.html)
  if (e.target.closest('#card-pantallas')) {
    window.location.href = './pantallas.html';
    return;
  }

  // Botón "Volver"
  if (e.target.closest('#btn-back')) {
    window.history.back();
    return;
  }
});