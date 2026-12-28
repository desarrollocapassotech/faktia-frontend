import { Navigate, Outlet, Route, Routes, useParams } from 'react-router-dom';
import { RequireAuth } from './auth/RequireAuth';
import { ConsultasAsistentePage } from './admin/ConsultasAsistentePage';
import { UsoAsistentePage } from './admin/UsoAsistentePage';
import { EmpresaPage } from './admin/EmpresaPage';
import { OlvidePasswordPage, RestablecerPasswordPage } from './pages/RecuperarPasswordPage';
import { EmpresasPage } from './admin/EmpresasPage';
import { LayoutAdmin } from './admin/LayoutAdmin';
import { LoginAdminPage } from './admin/LoginAdminPage';
import { NuevaEmpresaPage } from './admin/NuevaEmpresaPage';
import { ProveedorAdmin } from './admin/ProveedorAdmin';
import { PrimerosPasosPage } from './pages/PrimerosPasosPage';
import { InicioPage } from './pages/InicioPage';
import { AppLayout } from './components/AppLayout';
import { ClienteDetallePage } from './pages/clientes/ClienteDetallePage';
import { ClientePage } from './pages/clientes/ClientePage';
import { ClientesPage } from './pages/clientes/ClientesPage';
import { ComprobanteDetallePage } from './pages/comprobantes/ComprobanteDetallePage';
import { ComprobantesPage } from './pages/comprobantes/ComprobantesPage';
import { NuevoComprobantePage } from './pages/comprobantes/NuevoComprobantePage';
import { AccesoPage } from './pages/AccesoPage';
import { ConfiguracionPage } from './pages/configuracion/ConfiguracionPage';
import { CuentaClientePage } from './pages/cuenta-corriente/CuentaClientePage';
import { CuentaCorrientePage } from './pages/cuenta-corriente/CuentaCorrientePage';
import { CuentaProveedorPage } from './pages/cuenta-corriente/CuentaProveedorPage';
import { ImportacionDetallePage } from './pages/importaciones/ImportacionDetallePage';
import { RUTA_CREACION_MASIVA, RUTA_RECIBO, rutaImportacion } from './lib/rutas';
import { LoginPage } from './pages/LoginPage';
import { PerfilPage } from './pages/PerfilPage';
import { NuevoProyectoPage } from './pages/proyectos/NuevoProyectoPage';
import { BibliotecaPage } from './pages/presupuestos/BibliotecaPage';
import { CajaPage } from './pages/caja/CajaPage';
import { ChequesPage } from './pages/caja/ChequesPage';
import { ResumenCajaPage } from './pages/caja/ResumenCajaPage';
import { ListadoPage } from './pages/materiales/ListadoPage';
import { MaterialesPage } from './pages/materiales/MaterialesPage';
import { ProveedorPage } from './pages/proveedores/ProveedorPage';
import { ProveedoresPage } from './pages/proveedores/ProveedoresPage';
import { PresupuestoPage } from './pages/presupuestos/PresupuestoPage';
import { PresupuestosPage } from './pages/presupuestos/PresupuestosPage';
import { ProyectoDetallePage } from './pages/proyectos/ProyectoDetallePage';
import { ProyectosPage } from './pages/proyectos/ProyectosPage';
import { ReciboDetallePage } from './pages/recibos/ReciboDetallePage';
import { RegistroPage } from './pages/RegistroPage';
import { VerificarReciboPage } from './pages/VerificarReciboPage';

function RedirigirImportacion() {
  const { id = '' } = useParams();
  return <Navigate to={rutaImportacion(id)} replace />;
}

/** Al entrar (el login lleva a "/"): si la empresa no terminó de configurarse, lo primero es eso. */
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      {/* Panel de administración de Faktia: sesión propia, separada de la de las empresas. */}
      <Route
        path="/admin"
        element={
          <ProveedorAdmin>
            <Outlet />
          </ProveedorAdmin>
        }
      >
        <Route path="login" element={<LoginAdminPage />} />
        <Route path="olvide" element={<OlvidePasswordPage admin />} />
        <Route path="restablecer" element={<RestablecerPasswordPage admin />} />
        <Route element={<LayoutAdmin />}>
          <Route index element={<Navigate to="empresas" replace />} />
          <Route path="empresas" element={<EmpresasPage />} />
          <Route path="empresas/nueva" element={<NuevaEmpresaPage />} />
          <Route path="empresas/:id" element={<EmpresaPage />} />
          <Route path="consultas" element={<ConsultasAsistentePage />} />
          <Route path="uso" element={<UsoAsistentePage />} />
          <Route path="*" element={<Navigate to="empresas" replace />} />
        </Route>
      </Route>
      <Route path="/registro" element={<RegistroPage />} />
      <Route path="/olvide" element={<OlvidePasswordPage />} />
      <Route path="/restablecer" element={<RestablecerPasswordPage />} />
      <Route path="/acceso" element={<AccesoPage />} />
      {/* Pública: a dónde lleva el QR de un recibo. */}
      <Route path="/verificar/recibo/:id" element={<VerificarReciboPage />} />
      <Route
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        {/* Si falta configurar, AppLayout lo avisa con un modal al ingresar. */}
        <Route index element={<InicioPage />} />
        <Route path="primeros-pasos" element={<PrimerosPasosPage />} />
        <Route path="comprobantes" element={<ComprobantesPage />} />
        <Route path="comprobantes/nuevo" element={<NuevoComprobantePage />} />
        <Route path="comprobantes/importaciones/:id" element={<ImportacionDetallePage />} />
        <Route path="comprobantes/recibos/:id" element={<ReciboDetallePage />} />
        <Route path="comprobantes/:id" element={<ComprobanteDetallePage />} />
        {/* Importaciones y Recibos pasaron a Nuevo comprobante (Factura masiva / Recibo): las URLs viejas redirigen. */}
        <Route path="importaciones" element={<Navigate to={RUTA_CREACION_MASIVA} replace />} />
        <Route path="importaciones/:id" element={<RedirigirImportacion />} />
        <Route path="recibos" element={<Navigate to={RUTA_RECIBO} replace />} />
        <Route path="clientes" element={<ClientesPage />} />
        <Route path="clientes/nuevo" element={<ClientePage />} />
        <Route path="clientes/:id" element={<ClienteDetallePage />} />
        <Route path="clientes/:id/editar" element={<ClientePage />} />
        <Route path="proveedores" element={<ProveedoresPage />} />
        <Route path="proveedores/nuevo" element={<ProveedorPage />} />
        <Route path="proveedores/:id/editar" element={<ProveedorPage />} />
        <Route path="proyectos" element={<ProyectosPage />} />
        <Route path="proyectos/nuevo" element={<NuevoProyectoPage />} />
        <Route path="proyectos/:id" element={<ProyectoDetallePage />} />
        <Route path="presupuestos" element={<PresupuestosPage />} />
        <Route path="presupuestos/nuevo" element={<PresupuestoPage />} />
        <Route path="presupuestos/frecuentes" element={<BibliotecaPage />} />
        <Route path="presupuestos/biblioteca" element={<Navigate to="/presupuestos/frecuentes" replace />} />
        <Route path="presupuestos/:id" element={<PresupuestoPage />} />
        <Route path="materiales" element={<MaterialesPage />} />
        <Route path="materiales/listados/nuevo" element={<ListadoPage />} />
        <Route path="materiales/listados/:id" element={<ListadoPage />} />
        <Route path="cuenta-corriente" element={<CuentaCorrientePage />} />
        <Route path="cuenta-corriente/proveedores/:proveedorId" element={<CuentaProveedorPage />} />
        <Route path="cuenta-corriente/:clienteId" element={<CuentaClientePage />} />
        <Route path="caja" element={<CajaPage />} />
        <Route path="caja/resumen" element={<ResumenCajaPage />} />
        <Route path="caja/cheques" element={<ChequesPage />} />
        <Route path="configuracion" element={<ConfiguracionPage />} />
        <Route path="perfil" element={<PerfilPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
