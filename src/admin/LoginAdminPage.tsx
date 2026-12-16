import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { MarcoPublico } from '@/components/MarcoPublico';
import { AlertaError, Boton, Campo, Entrada, EntradaPassword } from '@/components/ui';
import { useAdmin } from './contexto';

/** Ingreso al panel de administración de Faktia (no es el login de las empresas). */
export function LoginAdminPage() {
  const { estado, ingresar } = useAdmin();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [enviando, setEnviando] = useState(false);
  const destino = (location.state as { desde?: string } | null)?.desde ?? '/admin/empresas';
  if (estado === 'autenticado') return <Navigate to={destino} replace />;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setEnviando(true);
    try {
      await ingresar(email, password);
      navigate(destino, { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <MarcoPublico>
      <form onSubmit={enviar} className="space-y-4">
        <h1 className="fk-subtitulo text-center">Administración de Faktia</h1>
        <Campo etiqueta="Correo electrónico">
          <Entrada type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required autoFocus />
        </Campo>
        <Campo etiqueta="Contraseña">
          <EntradaPassword value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </Campo>
        <p className="text-right text-sm">
          <Link to="/admin/olvide" className="font-medium text-fk-fiordo underline-offset-2 hover:underline">
            ¿Olvidaste tu contraseña?
          </Link>
        </p>
        <AlertaError error={error} />
        <Boton type="submit" cargando={enviando} className="w-full">
          Ingresar
        </Boton>
      </form>
    </MarcoPublico>
  );
}
