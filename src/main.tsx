import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './auth/AuthProvider';
import { ApiError } from './lib/api';
import { migrarClavesViejas } from './lib/storage';
import { toast } from './lib/toasts';
import { AvisoCambios } from './components/AvisoCambios';
import { ErrorInesperado } from './components/ErrorInesperado';
import { Toasts } from './components/Toasts';
import { Tooltip } from './components/Tooltip';
import { Confirmacion } from './components/Confirmacion';
import { CargadorEsquina } from './components/ui';
import './index.css';

// Antes de que el AuthProvider lea la sesión guardada.
migrarClavesViejas();

const queryClient = new QueryClient({
  // Toasts de todas las mutaciones, con los mensajes de su `meta` (ver lib/toasts.ts).
  mutationCache: new MutationCache({
    onSuccess: (_datos, _variables, _resultado, mutacion) => {
      const mensaje = mutacion.meta?.exito;
      if (mensaje) toast.exito(mensaje);
    },
    onError: (error, _variables, _resultado, mutacion) => {
      const titulo = mutacion.meta?.error;
      if (titulo === false) return;
      // 401: la sesión venció y el AuthProvider ya manda al login.
      if (error instanceof ApiError && error.status === 401) return;
      const detalle = error instanceof Error ? error.message : 'Ocurrió un error.';
      if (titulo) toast.error(titulo, detalle);
      else toast.error(detalle);
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Al volver a una pantalla se muestra enseguida lo último que se vio y se actualiza por detrás
      // (por defecto la caché se borra a los 5 minutos y la pantalla vuelve a arrancar en esqueleto).
      gcTime: 30 * 60_000,
      refetchOnWindowFocus: false,
      // No reintentar errores del cliente (4xx): no se van a arreglar solos.
      retry: (intentos, error) => !(error instanceof ApiError && error.status >= 400 && error.status < 500) && intentos < 2,
    },
  },
});

// Las rutas están en App.tsx; el router va así (y no con <BrowserRouter>) para poder frenar la salida de una
// pantalla con cambios sin guardar (AvisoCambios).
const router = createBrowserRouter([
  {
    path: '*',
    errorElement: <ErrorInesperado />,
    element: (
      <>
        <AuthProvider>
          <App />
        </AuthProvider>
        <AvisoCambios />
      </>
    ),
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toasts />
      <Confirmacion />
      <CargadorEsquina />
      <Tooltip />
    </QueryClientProvider>
  </StrictMode>,
);
