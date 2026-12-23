import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/auth/auth-context';
import { KeyRound } from 'lucide-react';
import { AlertaError, Aviso, Boton, BotonCancelar, Campo, EncabezadoPagina, Entrada, EntradaPassword, Tarjeta } from '@/components/ui';
import { useCambiosSinGuardar } from '@/lib/cambios';

export function PerfilPage() {
  return (
    <div className="space-y-8">
      <EncabezadoPagina titulo="Mi perfil" tituloEnBarra />
      {/* En pantallas anchas, lado a lado: los datos y la contraseña. */}
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <DatosPersonales />
        <CambiarPassword />
      </div>
    </div>
  );
}

function DatosPersonales() {
  const { usuario, tenant, actualizarNombre } = useAuth();
  const [nombre, setNombre] = useState(usuario?.nombre ?? '');
  const [guardado, setGuardado] = useState(false);

  const guardar = useMutation({
    meta: { exito: 'Nombre actualizado.', error: 'No se pudo guardar el nombre.' },
    mutationFn: () => actualizarNombre(nombre.trim()),
    onSuccess: () => setGuardado(true),
  });
  useCambiosSinGuardar(nombre, guardar);

  function enviar(e: FormEvent) {
    e.preventDefault();
    guardar.mutate();
  }

  return (
    <Tarjeta titulo="Datos personales">
      <form onSubmit={enviar} className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Campo etiqueta="Nombre" className="sm:col-span-2">
            <Entrada
              value={nombre}
              onChange={(e) => {
                setNombre(e.target.value);
                setGuardado(false);
              }}
              maxLength={120}
              autoComplete="name"
              placeholder="Tu nombre y apellido"
            />
          </Campo>
          <Campo etiqueta="Correo electrónico" ayuda="Con este correo electrónico entrás a Faktia. Por ahora no se puede cambiar.">
            <Entrada value={usuario?.email ?? ''} disabled />
          </Campo>
          <Campo
            etiqueta="Empresa"
            ayuda={
              <>
                Los datos de la empresa se editan en{' '}
                <Link to="/configuracion" className="font-semibold text-fk-fiordo underline underline-offset-2">
                  Configuración
                </Link>
                .
              </>
            }
          >
            <Entrada value={tenant?.nombre ?? ''} disabled />
          </Campo>
        </div>
        <AlertaError error={guardar.error} />
        {guardado && <Aviso tono="verde">Datos guardados.</Aviso>}
        <div className="flex justify-end">
          <Boton type="submit" cargando={guardar.isPending} disabled={nombre.trim() === (usuario?.nombre ?? '')}>
            Guardar
          </Boton>
        </div>
      </form>
    </Tarjeta>
  );
}

function CambiarPassword() {
  const { usuario, cambiarPassword } = useAuth();
  // Los usuarios que vinieron de una integración no tienen contraseña: la crean sin pedir la actual.
  const tienePassword = usuario?.tienePassword !== false;
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [repetida, setRepetida] = useState('');
  const [listo, setListo] = useState(false);
  // Cerrado hasta que se pide: así no se completa sin querer (ni lo autocompleta el navegador).
  const [abierto, setAbierto] = useState(false);

  const noCoinciden = repetida.length > 0 && nueva !== repetida;

  const cambiar = useMutation({
    meta: { exito: 'Contraseña actualizada.', error: 'No se pudo cambiar la contraseña.' },
    mutationFn: () => cambiarPassword({ ...(tienePassword ? { passwordActual: actual } : {}), passwordNueva: nueva }),
    onSuccess: () => {
      setActual('');
      setNueva('');
      setRepetida('');
      setListo(true);
      setAbierto(false);
    },
  });
  useCambiosSinGuardar([actual, nueva, repetida], cambiar);

  function enviar(e: FormEvent) {
    e.preventDefault();
    if (nueva !== repetida) return;
    cambiar.mutate();
  }

  function limpiarAviso() {
    setListo(false);
  }

  function cancelar() {
    setActual('');
    setNueva('');
    setRepetida('');
    cambiar.reset();
    setAbierto(false);
  }

  const accion = tienePassword ? 'Cambiar contraseña' : 'Crear contraseña';
  if (!abierto) {
    return (
      <Tarjeta titulo="Contraseña">
        <div className="space-y-5">
          <p className="text-fk-gris-texto">
            {tienePassword ? 'Es la que usás para entrar a Faktia con tu correo electrónico.' : 'Entraste desde otro sistema. Creá una contraseña si querés entrar también con tu correo electrónico.'}
          </p>
          {listo && <Aviso tono="verde">Contraseña actualizada. Cerramos tus sesiones en otros dispositivos.</Aviso>}
          <div className="flex justify-end">
            <Boton
              variante="terciario"
              onClick={() => {
                setListo(false);
                setAbierto(true);
              }}
            >
              <KeyRound className="h-4 w-4" strokeWidth={1.75} aria-hidden />
              {accion}
            </Boton>
          </div>
        </div>
      </Tarjeta>
    );
  }

  return (
    <Tarjeta titulo="Contraseña">
      <form onSubmit={enviar} className="space-y-5">
        {tienePassword && (
          <Campo etiqueta="Contraseña actual">
            <EntradaPassword
              value={actual}
              onChange={(e) => {
                setActual(e.target.value);
                limpiarAviso();
              }}
              required
              autoComplete="current-password"
              autoFocus
            />
          </Campo>
        )}
        <Campo etiqueta="Contraseña nueva" ayuda="Al menos 10 caracteres.">
          <EntradaPassword
            value={nueva}
            onChange={(e) => {
              setNueva(e.target.value);
              limpiarAviso();
            }}
            required
            minLength={10}
            maxLength={72}
            autoComplete="new-password"
          />
        </Campo>
        <Campo etiqueta="Repetí la contraseña nueva" error={noCoinciden ? 'Las contraseñas no coinciden.' : null}>
          <EntradaPassword
            value={repetida}
            onChange={(e) => {
              setRepetida(e.target.value);
              limpiarAviso();
            }}
            required
            maxLength={72}
            autoComplete="new-password"
            aria-invalid={noCoinciden}
          />
        </Campo>
        <AlertaError error={cambiar.error} />
        <div className="flex justify-end gap-2">
          <BotonCancelar onClick={cancelar} disabled={cambiar.isPending} />
          <Boton type="submit" cargando={cambiar.isPending} disabled={noCoinciden}>
            {accion}
          </Boton>
        </div>
      </form>
    </Tarjeta>
  );
}
