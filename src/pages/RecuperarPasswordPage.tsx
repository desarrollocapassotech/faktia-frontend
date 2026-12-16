import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { claseBoton } from '@/components/estilos';
import { MarcoIngreso } from '@/components/MarcoIngreso';
import { MarcoPublico } from '@/components/MarcoPublico';
import { AlertaError, Aviso, Boton, Campo, Entrada, EntradaPassword } from '@/components/ui';
import { api } from '@/lib/api';

/** `admin`: el panel de Faktia, con su propio marco y sus propias rutas. */
type Props = { admin?: boolean };

const base = (admin?: boolean) => (admin ? '/admin/auth' : '/auth');
const login = (admin?: boolean) => (admin ? '/admin/login' : '/login');

function Marco({ admin, titulo, bajada, children }: Props & { titulo: string; bajada: string; children: ReactNode }) {
  if (!admin) return <MarcoIngreso titulo={titulo} bajada={bajada}>{children}</MarcoIngreso>;
  return (
    <MarcoPublico>
      <div className="space-y-4">
        <div className="space-y-1 text-center">
          <h1 className="fk-subtitulo">{titulo}</h1>
          <p className="text-sm text-fk-gris-texto">{bajada}</p>
        </div>
        {children}
      </div>
    </MarcoPublico>
  );
}

const volver = (admin?: boolean) => (
  <p className="text-center text-sm">
    <Link to={login(admin)} className="font-semibold text-fk-fiordo underline-offset-2 hover:underline">
      Volver a ingresar
    </Link>
  </p>
);

/** Pide el enlace por correo. Siempre contesta lo mismo, para no decir qué correos tienen cuenta. */
export function OlvidePasswordPage({ admin }: Props) {
  const [email, setEmail] = useState('');
  const pedir = useMutation({
    // El error y el resultado se ven en el formulario.
    meta: { error: false },
    mutationFn: () => api<{ mensaje: string }>(`${base(admin)}/olvide-password`, { method: 'POST', body: { email } }),
  });

  function enviar(e: FormEvent) {
    e.preventDefault();
    pedir.mutate();
  }

  return (
    <Marco admin={admin} titulo="¿Olvidaste tu contraseña?" bajada="Escribí tu correo electrónico y te mandamos un enlace para crear una nueva.">
      {pedir.isSuccess ? (
        <div className="grid gap-5">
          <Aviso tono="verde">{pedir.data.mensaje}</Aviso>
          {volver(admin)}
        </div>
      ) : (
        <form onSubmit={enviar} className="grid gap-5">
          <Campo etiqueta="Correo electrónico">
            <Entrada type="email" autoComplete="username" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} />
          </Campo>
          <AlertaError error={pedir.error} />
          <Boton type="submit" cargando={pedir.isPending} className="w-full">
            Mandarme el enlace
          </Boton>
          {volver(admin)}
        </form>
      )}
    </Marco>
  );
}

/** Se llega desde el enlace del correo: crea la contraseña nueva y cierra las sesiones abiertas. */
export function RestablecerPasswordPage({ admin }: Props) {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [repetida, setRepetida] = useState('');
  const [error, setError] = useState<string | null>(null);
  const cambiar = useMutation({
    meta: { error: false },
    mutationFn: () => api<{ mensaje: string }>(`${base(admin)}/restablecer-password`, { method: 'POST', body: { token, password } }),
  });

  function enviar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 10) return setError('La contraseña debe tener al menos 10 caracteres.');
    if (password !== repetida) return setError('Las dos contraseñas no son iguales.');
    cambiar.mutate();
  }

  if (!token) {
    return (
      <Marco admin={admin} titulo="El enlace no está completo" bajada="Abrilo de nuevo desde el correo, o pedí uno nuevo.">
        <div className="grid gap-5">
          <Link to={admin ? '/admin/olvide' : '/olvide'} className={`${claseBoton('primario')} w-full`}>
            Pedir otro enlace
          </Link>
          {volver(admin)}
        </div>
      </Marco>
    );
  }

  return (
    <Marco admin={admin} titulo="Creá tu contraseña nueva" bajada="Al guardarla, se cierran las sesiones que tengas abiertas.">
      {cambiar.isSuccess ? (
        <div className="grid gap-5">
          <Aviso tono="verde">{cambiar.data.mensaje}</Aviso>
          <Link to={login(admin)} className={`${claseBoton('primario')} w-full`}>
            Ingresar
          </Link>
        </div>
      ) : (
        <form onSubmit={enviar} className="grid gap-5">
          <Campo etiqueta="Contraseña nueva" ayuda="Al menos 10 caracteres.">
            <EntradaPassword autoComplete="new-password" required minLength={10} maxLength={72} autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
          </Campo>
          <Campo etiqueta="Repetila">
            <EntradaPassword autoComplete="new-password" required maxLength={72} value={repetida} onChange={(e) => setRepetida(e.target.value)} />
          </Campo>
          <AlertaError mensaje={error} error={cambiar.error} />
          {cambiar.error && (
            <p className="text-center text-sm">
              <Link to={admin ? '/admin/olvide' : '/olvide'} className="font-semibold text-fk-fiordo underline-offset-2 hover:underline">
                Pedir otro enlace
              </Link>
            </p>
          )}
          <Boton type="submit" cargando={cambiar.isPending} className="w-full">
            Guardar contraseña
          </Boton>
        </form>
      )}
    </Marco>
  );
}
