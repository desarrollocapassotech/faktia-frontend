import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { Blocks, History, KeyRound, LogOut, Plus, Store, UserCheck, UserCog, UserX, Users } from 'lucide-react';
import { EsqueletoPagina } from '@/components/Esqueletos';
import {
  AccionesModal,
  AlertaError,
  BarraAcciones,
  Boton, BotonCancelar,
  BotonIcono,
  Campo,
  ContenedorTabla,
  EncabezadoPagina,
  Entrada,
  Etiqueta,
  EtiquetaEstado,
  Modal,
  Selector,
  Tarjeta,
  Vacio,
} from '@/components/ui';
import { confirmarSalida, useCambiosSinGuardar } from '@/lib/cambios';
import { confirmar } from '@/lib/confirmar';
import { CONDICIONES_IVA, cuit, ESTADOS_EMPRESA, ESTADOS_USUARIO, fecha, fechaHora } from '@/lib/formato';
import { NOMBRES_MODULO, type Modulo } from '@/lib/modulos';
import { toast } from '@/lib/toasts';
import { useApiAdmin } from './contexto';
import { PasswordTemporalModal } from './PasswordTemporal';
import { SelectorModulos } from './SelectorModulos';
import type { AccionAdmin, ConPassword, EmpresaDetalle, UsuarioAdmin } from './tipos';

const PESTANAS = [
  { id: 'datos', texto: 'Datos y módulos', icono: Blocks },
  { id: 'usuarios', texto: 'Usuarios', icono: Users },
  { id: 'actividad', texto: 'Actividad', icono: History },
] as const;
type Pestana = (typeof PESTANAS)[number]['id'];

/** Una empresa: datos, módulos contratados, suspensión, usuarios con sus accesos y lo que se cambió. */
export function EmpresaPage() {
  const { id = '' } = useParams();
  const { pedir } = useApiAdmin();
  const queryClient = useQueryClient();
  const [pestana, setPestana] = useState<Pestana>('datos');
  const { data: e, error } = useQuery({ queryKey: ['admin', 'empresa', id], queryFn: () => pedir<EmpresaDetalle>(`/empresas/${id}`) });

  const estado = useMutation({
    mutationFn: (activo: boolean) => pedir<EmpresaDetalle>(`/empresas/${id}`, 'PATCH', { activo }),
    meta: { error: 'No se pudo cambiar el estado de la empresa.' },
    onSuccess: (d) => {
      queryClient.setQueryData(['admin', 'empresa', id], d);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'empresas'] });
      toast.exito(d.activo ? 'Empresa reactivada.' : 'Empresa suspendida.');
    },
  });

  async function cambiarEstado(activo: boolean) {
    const ok = await confirmar(
      activo
        ? { titulo: '¿Reactivar la empresa?', mensaje: 'Sus usuarios vuelven a poder entrar y sus integraciones vuelven a funcionar.', accion: 'Reactivar' }
        : {
            titulo: '¿Suspender la empresa?',
            mensaje: 'Nadie de la empresa va a poder entrar y sus API keys dejan de funcionar. Los datos no se borran y se puede reactivar.',
            accion: 'Suspender',
            peligro: true,
          },
    );
    if (ok) estado.mutate(activo);
  }

  if (error) return <AlertaError error={error} />;
  if (!e) return <EsqueletoPagina migas={[{ texto: 'Empresas', a: '/admin/empresas' }]} junto acciones={1} />;

  return (
    <div className="space-y-6">
      <EncabezadoPagina
        titulo={e.nombreFantasia}
        tituloEnBarra
        migas={[{ texto: 'Empresas', a: '/admin/empresas' }, { texto: e.nombreFantasia }]}
        junto={<EtiquetaEstado estado={ESTADOS_EMPRESA[e.activo ? 'activa' : 'suspendida']} />}
        acciones={
          e.activo ? (
            <Boton variante="destructivo" onClick={() => void cambiarEstado(false)} cargando={estado.isPending}>
              Suspender
            </Boton>
          ) : (
            <Boton variante="secundario" onClick={() => void cambiarEstado(true)} cargando={estado.isPending}>
              Reactivar
            </Boton>
          )
        }
      />
      <div role="tablist" aria-label="Empresa" className="-mx-4 flex gap-1 overflow-x-auto border-b border-fk-borde px-4 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
        {PESTANAS.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={pestana === p.id}
            onClick={async () => (await confirmarSalida()) && setPestana(p.id)}
            className={`-mb-px inline-flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-sm whitespace-nowrap ${
              pestana === p.id ? 'border-fk-fiordo font-semibold text-fk-fiordo' : 'border-transparent font-medium text-fk-gris-texto hover:text-fk-grafito'
            }`}
          >
            <p.icono className="h-4 w-4" strokeWidth={1.75} aria-hidden />
            {p.texto}
            {p.id === 'usuarios' && <span className="text-xs text-fk-gris-texto tabular-nums">{e.usuarios.length}</span>}
          </button>
        ))}
      </div>
      {pestana === 'datos' && <Datos key={e.id + e.modulos.join() + e.nombreFantasia + e.etiquetaProyecto} empresa={e} />}
      {pestana === 'usuarios' && <UsuariosEmpresa empresa={e} />}
      {pestana === 'actividad' && <Actividad acciones={e.acciones} />}
    </div>
  );
}

function Dato({ titulo, valor }: { titulo: string; valor: ReactNode }) {
  return (
    <div className="min-w-0 space-y-1">
      <dt className="fk-etiqueta">{titulo}</dt>
      <dd className="font-medium break-words">{valor}</dd>
    </div>
  );
}

function Datos({ empresa: e }: { empresa: EmpresaDetalle }) {
  const { pedir } = useApiAdmin();
  const queryClient = useQueryClient();
  const [nombre, setNombre] = useState(e.nombreFantasia);
  const [etiqueta, setEtiqueta] = useState(e.etiquetaProyecto);
  const [etiquetaPlural, setEtiquetaPlural] = useState(e.etiquetaProyectoPlural);
  const [modulos, setModulos] = useState<Modulo[]>(e.modulos);
  const guardar = useMutation({
    mutationFn: () =>
      pedir<EmpresaDetalle>(`/empresas/${e.id}`, 'PATCH', { nombreFantasia: nombre.trim(), etiquetaProyecto: etiqueta.trim(), etiquetaProyectoPlural: etiquetaPlural.trim(), modulos }),
    meta: { exito: 'Empresa actualizada.', error: 'No se pudieron guardar los cambios.' },
    onSuccess: (d) => {
      queryClient.setQueryData(['admin', 'empresa', e.id], d);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'empresas'] });
    },
  });
  useCambiosSinGuardar([nombre, etiqueta, etiquetaPlural, modulos], guardar);
  const quitados = e.modulos.filter((m) => !modulos.includes(m));

  async function enviar(ev: FormEvent) {
    ev.preventDefault();
    if (quitados.length) {
      const ok = await confirmar({
        titulo: '¿Quitar módulos?',
        mensaje: `La empresa deja de ver ${quitados.map((m) => NOMBRES_MODULO[m]).join(', ')}. Sus datos no se borran: vuelven si se habilita de nuevo.`,
        accion: 'Guardar',
        peligro: true,
      });
      if (!ok) return;
    }
    guardar.mutate();
  }

  return (
    <form onSubmit={(ev) => void enviar(ev)} className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-2 xl:items-start">
        <div className="min-w-0 space-y-6">
          <Tarjeta titulo="Datos fiscales">
            <dl className="grid gap-5 text-sm sm:grid-cols-2">
              <Dato titulo="Razón social" valor={e.razonSocial ?? '—'} />
              <Dato titulo="CUIT" valor={<span className="tabular-nums">{e.cuit ? cuit(e.cuit) : '—'}</span>} />
              <Dato titulo="Condición IVA" valor={e.condicionIva ? CONDICIONES_IVA[e.condicionIva] : '—'} />
              <Dato titulo="ARCA" valor={e.ambienteArca === 'PRODUCCION' ? <Etiqueta tono="ok">Producción</Etiqueta> : <Etiqueta tono="pendiente">Pruebas</Etiqueta>} />
              <Dato titulo="Identificador" valor={<span className="font-mono text-xs">{e.slug}</span>} />
              <Dato titulo="Alta" valor={<span className="tabular-nums">{fecha(e.createdAt)}</span>} />
            </dl>
            {!e.datosFiscalesCompletos && <p className="mt-4 text-sm text-fk-gris-texto">La empresa todavía no completó sus datos fiscales (los carga ella en Configuración).</p>}
          </Tarjeta>
          <Tarjeta titulo="Nombre y etiquetas">
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="Nombre" className="sm:col-span-2">
                <Entrada value={nombre} onChange={(ev) => setNombre(ev.target.value)} required maxLength={120} />
              </Campo>
              <Campo etiqueta="Cómo llama a sus proyectos">
                <Entrada value={etiqueta} onChange={(ev) => setEtiqueta(ev.target.value)} required maxLength={40} />
              </Campo>
              <Campo etiqueta="En plural">
                <Entrada value={etiquetaPlural} onChange={(ev) => setEtiquetaPlural(ev.target.value)} required maxLength={40} />
              </Campo>
            </div>
          </Tarjeta>
        </div>
        <Tarjeta titulo="Módulos contratados" className="min-w-0">
          <SelectorModulos value={modulos} onChange={setModulos} />
        </Tarjeta>
      </div>
      <AlertaError error={guardar.error} />
      <BarraAcciones>
        <Boton type="submit" cargando={guardar.isPending}>
          Guardar cambios
        </Boton>
      </BarraAcciones>
    </form>
  );
}

function UsuariosEmpresa({ empresa }: { empresa: EmpresaDetalle }) {
  const { pedir } = useApiAdmin();
  const queryClient = useQueryClient();
  const [alta, setAlta] = useState(false);
  const [password, setPassword] = useState<{ email: string; password: string } | null>(null);
  const refrescar = () => void queryClient.invalidateQueries({ queryKey: ['admin', 'empresa', empresa.id] });

  const actualizar = useMutation({
    mutationFn: ({ u, cambios }: { u: UsuarioAdmin; cambios: { activo?: boolean; perfil?: UsuarioAdmin['perfil'] } }) =>
      pedir<UsuarioAdmin>(`/empresas/${empresa.id}/usuarios/${u.id}`, 'PATCH', cambios),
    meta: { error: 'No se pudo cambiar el usuario.' },
    onSuccess: (u, { cambios }) => {
      refrescar();
      if (cambios.perfil) toast.exito(u.perfil === 'EMPLEADO' ? 'Ahora es empleado de mostrador.' : 'Ahora es administrador.');
      else toast.exito(u.activo ? 'Usuario activado.' : 'Usuario desactivado.');
    },
  });
  const usaCaja = empresa.modulos.includes('caja');
  const restablecer = useMutation({
    mutationFn: (u: UsuarioAdmin) => pedir<ConPassword>(`/empresas/${empresa.id}/usuarios/${u.id}/restablecer-password`, 'POST'),
    meta: { exito: 'Contraseña nueva generada.', error: 'No se pudo generar la contraseña.' },
    onSuccess: (r, u) => {
      refrescar();
      setPassword({ email: u.email, password: r.password });
    },
  });
  const cerrar = useMutation({
    mutationFn: (u: UsuarioAdmin) => pedir(`/empresas/${empresa.id}/usuarios/${u.id}/cerrar-sesiones`, 'POST'),
    meta: { exito: 'Sesiones cerradas.', error: 'No se pudieron cerrar las sesiones.' },
    onSuccess: refrescar,
  });

  async function cambiarActivo(u: UsuarioAdmin) {
    const ok = await confirmar(
      u.activo
        ? { titulo: `¿Desactivar a ${u.email}?`, mensaje: 'No va a poder entrar y se cierran sus sesiones abiertas. Se puede volver a activar.', accion: 'Desactivar', peligro: true }
        : { titulo: `¿Activar a ${u.email}?`, mensaje: 'Va a poder entrar con su contraseña.', accion: 'Activar' },
    );
    if (ok) actualizar.mutate({ u, cambios: { activo: !u.activo } });
  }
  async function cambiarPerfil(u: UsuarioAdmin) {
    const aEmpleado = u.perfil !== 'EMPLEADO';
    const ok = await confirmar(
      aEmpleado
        ? { titulo: `¿Pasar a ${u.email} a empleado?`, mensaje: 'Solo va a ver la caja del día y lo que cargue él. No entra a facturación, clientes ni configuración.', accion: 'Pasar a empleado' }
        : { titulo: `¿Pasar a ${u.email} a administrador?`, mensaje: 'Va a ver y cambiar todo lo de la empresa.', accion: 'Pasar a administrador', peligro: true },
    );
    if (ok) actualizar.mutate({ u, cambios: { perfil: aEmpleado ? 'EMPLEADO' : 'ADMINISTRADOR' } });
  }
  async function pedirPassword(u: UsuarioAdmin) {
    const ok = await confirmar({
      titulo: '¿Generar una contraseña nueva?',
      mensaje: `La actual de ${u.email} deja de servir y se cierran sus sesiones. La nueva se muestra una sola vez.`,
      accion: 'Generar',
      peligro: true,
    });
    if (ok) restablecer.mutate(u);
  }
  async function cerrarSesiones(u: UsuarioAdmin) {
    const ok = await confirmar({ titulo: '¿Cerrar sus sesiones?', mensaje: `${u.email} va a tener que volver a ingresar en todos sus dispositivos.`, accion: 'Cerrar sesiones' });
    if (ok) cerrar.mutate(u);
  }

  return (
    <Tarjeta
      titulo="Usuarios"
      acciones={
        <Boton variante="terciario" onClick={() => setAlta(true)}>
          <Plus className="h-4 w-4" strokeWidth={2} aria-hidden />
          Agregar usuario
        </Boton>
      }
    >
      {empresa.usuarios.length === 0 ? (
        <Vacio>La empresa no tiene usuarios.</Vacio>
      ) : (
        <ContenedorTabla>
          <table className="fk-tabla">
            <thead>
              <tr>
                <th>Usuario</th>
                <th>Estado</th>
                <th>Ingreso</th>
                <th data-movil="detalle" data-etiqueta-movil="Acceso">
                  Último acceso
                </th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {empresa.usuarios.map((u) => (
                <tr key={u.id} className={u.activo ? '' : 'text-fk-gris-texto'}>
                  <td>
                    <span className="font-medium break-all">{u.email}</span>
                    {u.nombre && <span className="block text-xs text-fk-gris-texto">{u.nombre}</span>}
                    {u.perfil === 'EMPLEADO' && (
                      <Etiqueta tono="info" className="mt-1 flex w-fit">
                        Empleado de mostrador
                      </Etiqueta>
                    )}
                  </td>
                  <td>
                    <EtiquetaEstado estado={ESTADOS_USUARIO[u.activo ? 'activo' : 'inactivo']} />
                  </td>
                  <td className="text-sm">{u.tienePassword ? 'Con contraseña' : 'Solo por integración'}</td>
                  <td className="tabular-nums">{u.ultimoAcceso ? fechaHora(u.ultimoAcceso) : 'Nunca'}</td>
                  <td className="whitespace-nowrap">
                    <div className="flex gap-1">
                      <BotonIcono etiqueta="Generar contraseña nueva" icono={KeyRound} onClick={() => void pedirPassword(u)} disabled={!u.activo} />
                      <BotonIcono etiqueta="Cerrar sus sesiones" icono={LogOut} onClick={() => void cerrarSesiones(u)} disabled={!u.activo} />
                      {(usaCaja || u.perfil === 'EMPLEADO') && (
                        <BotonIcono
                          etiqueta={u.perfil === 'EMPLEADO' ? 'Pasar a administrador' : 'Pasar a empleado de mostrador'}
                          icono={u.perfil === 'EMPLEADO' ? UserCog : Store}
                          onClick={() => void cambiarPerfil(u)}
                        />
                      )}
                      <BotonIcono etiqueta={u.activo ? 'Desactivar' : 'Activar'} icono={u.activo ? UserX : UserCheck} peligro={u.activo} onClick={() => void cambiarActivo(u)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ContenedorTabla>
      )}
      {alta && (
        <AltaUsuarioModal
          empresaId={empresa.id}
          conPerfiles={usaCaja}
          onCerrar={() => setAlta(false)}
          onCreado={(email, pass) => {
            setAlta(false);
            refrescar();
            setPassword({ email, password: pass });
          }}
        />
      )}
      {password && <PasswordTemporalModal email={password.email} password={password.password} onCerrar={() => setPassword(null)} />}
    </Tarjeta>
  );
}

function AltaUsuarioModal({
  empresaId,
  conPerfiles,
  onCerrar,
  onCreado,
}: {
  empresaId: string;
  /** Con la caja habilitada se elige si es de la oficina o del mostrador. */
  conPerfiles: boolean;
  onCerrar: () => void;
  onCreado: (email: string, password: string) => void;
}) {
  const { pedir } = useApiAdmin();
  const [email, setEmail] = useState('');
  const [nombre, setNombre] = useState('');
  const [perfil, setPerfil] = useState<UsuarioAdmin['perfil']>('ADMINISTRADOR');
  const crear = useMutation({
    mutationFn: () => pedir<ConPassword>(`/empresas/${empresaId}/usuarios`, 'POST', { email: email.trim(), nombre: nombre.trim() || undefined, perfil }),
    meta: { exito: 'Usuario creado.', error: 'No se pudo crear el usuario.' },
    onSuccess: (r) => onCreado(r.usuario?.email ?? email.trim(), r.password),
  });
  useCambiosSinGuardar([email, nombre, perfil], crear);
  return (
    <Modal abierto titulo="Agregar usuario" onCerrar={onCerrar}>
      <form
        className="space-y-4"
        onSubmit={(ev) => {
          ev.preventDefault();
          crear.mutate();
        }}
      >
        <Campo etiqueta="Correo electrónico">
          <Entrada type="email" value={email} onChange={(ev) => setEmail(ev.target.value)} required maxLength={120} autoFocus />
        </Campo>
        <Campo etiqueta="Nombre" ayuda="Opcional.">
          <Entrada value={nombre} onChange={(ev) => setNombre(ev.target.value)} maxLength={120} />
        </Campo>
        {conPerfiles && (
          <Campo etiqueta="Perfil" ayuda={perfil === 'EMPLEADO' ? 'Solo ve la caja del día y lo que carga él.' : undefined}>
            <Selector value={perfil} onChange={(ev) => setPerfil(ev.target.value as UsuarioAdmin['perfil'])}>
              <option value="ADMINISTRADOR">Administrador (oficina)</option>
              <option value="EMPLEADO">Empleado (mostrador)</option>
            </Selector>
          </Campo>
        )}
        <p className="text-sm text-fk-gris-texto">Se genera una contraseña temporal que se muestra una sola vez.</p>
        <AlertaError error={crear.error} />
        <AccionesModal>
          <BotonCancelar onClick={onCerrar} />
          <Boton type="submit" variante="secundario" cargando={crear.isPending}>
            Crear usuario
          </Boton>
        </AccionesModal>
      </form>
    </Modal>
  );
}

const TEXTO_ACCION: Record<string, string> = {
  'empresa.crear': 'Creó la empresa',
  'empresa.actualizar': 'Cambió los datos o los módulos',
  'empresa.suspender': 'Suspendió la empresa',
  'empresa.reactivar': 'Reactivó la empresa',
  'usuario.crear': 'Agregó un usuario',
  'usuario.actualizar': 'Cambió un usuario',
  'usuario.activar': 'Activó un usuario',
  'usuario.desactivar': 'Desactivó un usuario',
  'usuario.restablecer-password': 'Generó una contraseña nueva',
  'usuario.cerrar-sesiones': 'Cerró las sesiones de un usuario',
};

/** Detalle legible: el email del usuario o qué módulos se agregaron y quitaron. */
function detalleAccion(a: AccionAdmin): string {
  const d = a.detalle ?? {};
  if (typeof d.email === 'string') return d.email;
  const mod = d.modulos as { antes?: string[]; despues?: string[] } | string[] | undefined;
  if (Array.isArray(mod)) return mod.map((m) => NOMBRES_MODULO[m as Modulo] ?? m).join(', ');
  if (mod?.antes && mod.despues) {
    const mas = mod.despues.filter((m) => !mod.antes!.includes(m)).map((m) => `+ ${NOMBRES_MODULO[m as Modulo] ?? m}`);
    const menos = mod.antes.filter((m) => !mod.despues!.includes(m)).map((m) => `− ${NOMBRES_MODULO[m as Modulo] ?? m}`);
    return [...mas, ...menos].join(' · ');
  }
  const nombre = d.nombreFantasia as { despues?: string } | undefined;
  return nombre?.despues ? `Nombre: ${nombre.despues}` : '';
}

function Actividad({ acciones }: { acciones: AccionAdmin[] }) {
  return (
    <Tarjeta titulo="Actividad del panel">
      {acciones.length === 0 ? (
        <Vacio>Todavía no se hicieron cambios desde el panel.</Vacio>
      ) : (
        <ContenedorTabla>
          <table className="fk-tabla">
            <thead>
              <tr>
                <th>Qué</th>
                <th data-movil="texto">Detalle</th>
                <th>Quién</th>
                <th data-movil="meta">Cuándo</th>
              </tr>
            </thead>
            <tbody>
              {acciones.map((a) => (
                <tr key={a.id}>
                  <td className="font-medium">{TEXTO_ACCION[a.accion] ?? a.accion}</td>
                  <td className="text-sm break-words">{detalleAccion(a) || '—'}</td>
                  <td className="break-all">{a.administrador}</td>
                  <td className="tabular-nums whitespace-nowrap">{fechaHora(a.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ContenedorTabla>
      )}
    </Tarjeta>
  );
}
