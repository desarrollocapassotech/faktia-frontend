import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertaError, BarraAcciones, Boton, Campo, EncabezadoPagina, Entrada, Tarjeta } from '@/components/ui';
import { useCambiosSinGuardar } from '@/lib/cambios';
import { MODULOS, type Modulo } from '@/lib/modulos';
import { useApiAdmin } from './contexto';
import { PasswordTemporalModal } from './PasswordTemporal';
import { SelectorModulos } from './SelectorModulos';
import type { EmpresaDetalle, UsuarioAdmin } from './tipos';

/** "Ale Herrería" → "ale-herreria" (mismo criterio que el backend). */
function slugDe(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
}

/** Alta de una empresa con sus módulos y su primer usuario (recibe una contraseña temporal). */
export function NuevaEmpresaPage() {
  const { pedir } = useApiAdmin();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [nombre, setNombre] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTocado, setSlugTocado] = useState(false);
  const [modulos, setModulos] = useState<Modulo[]>(MODULOS.filter((m) => m !== 'caja')); // la caja se prende solo para comercios con mostrador
  const [etiqueta, setEtiqueta] = useState('Proyecto');
  const [etiquetaPlural, setEtiquetaPlural] = useState('Proyectos');
  const [email, setEmail] = useState('');
  const [nombreUsuario, setNombreUsuario] = useState('');
  const [creada, setCreada] = useState<{ empresaId: string; email: string; password: string } | null>(null);

  const crear = useMutation({
    mutationFn: () =>
      pedir<{ empresa: EmpresaDetalle; usuario: UsuarioAdmin; password: string }>('/empresas', 'POST', {
        nombreFantasia: nombre.trim(),
        slug: (slugTocado ? slug : slugDe(nombre)) || undefined,
        modulos,
        etiquetaProyecto: etiqueta.trim() || undefined,
        etiquetaProyectoPlural: etiquetaPlural.trim() || undefined,
        email: email.trim(),
        nombre: nombreUsuario.trim() || undefined,
      }),
    meta: { exito: 'Empresa creada.', error: 'No se pudo crear la empresa.' },
    onSuccess: (r) => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'empresas'] });
      setCreada({ empresaId: r.empresa.id, email: r.usuario.email, password: r.password });
    },
  });
  useCambiosSinGuardar([nombre, slug, modulos, etiqueta, etiquetaPlural, email, nombreUsuario], crear);

  function enviar(e: FormEvent) {
    e.preventDefault();
    crear.mutate();
  }

  return (
    <form onSubmit={enviar} className="space-y-6">
      <EncabezadoPagina titulo="Nueva empresa" tituloEnBarra migas={[{ texto: 'Empresas', a: '/admin/empresas' }, { texto: 'Nueva empresa' }]} />
      <div className="grid gap-6 xl:grid-cols-2 xl:items-start">
        <div className="min-w-0 space-y-6">
          <Tarjeta titulo="Empresa">
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="Nombre" className="sm:col-span-2" ayuda="Los datos fiscales los completa la empresa en Configuración.">
                <Entrada value={nombre} onChange={(e) => setNombre(e.target.value)} required maxLength={120} autoFocus />
              </Campo>
              <Campo etiqueta="Identificador" className="sm:col-span-2" ayuda="Se usa en el login si un correo electrónico tiene cuenta en varias empresas.">
                <Entrada
                  value={slugTocado ? slug : slugDe(nombre)}
                  onChange={(e) => {
                    setSlug(e.target.value.toLowerCase());
                    setSlugTocado(true);
                  }}
                  pattern="[a-z0-9-]{2,60}"
                  maxLength={60}
                />
              </Campo>
              <Campo etiqueta="Cómo llama a sus proyectos" ayuda="Por ejemplo: Obra.">
                <Entrada value={etiqueta} onChange={(e) => setEtiqueta(e.target.value)} maxLength={40} />
              </Campo>
              <Campo etiqueta="En plural">
                <Entrada value={etiquetaPlural} onChange={(e) => setEtiquetaPlural(e.target.value)} maxLength={40} />
              </Campo>
            </div>
          </Tarjeta>
          <Tarjeta titulo="Primer usuario">
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="Correo electrónico">
                <Entrada type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={120} />
              </Campo>
              <Campo etiqueta="Nombre" ayuda="Opcional.">
                <Entrada value={nombreUsuario} onChange={(e) => setNombreUsuario(e.target.value)} maxLength={120} />
              </Campo>
            </div>
            <p className="mt-3 text-sm text-fk-gris-texto">Al crear la empresa se genera una contraseña temporal para este usuario.</p>
          </Tarjeta>
        </div>
        <Tarjeta titulo="Módulos contratados" className="min-w-0">
          <SelectorModulos value={modulos} onChange={setModulos} />
        </Tarjeta>
      </div>
      <AlertaError error={crear.error} />
      <BarraAcciones>
        <Boton variante="terciario" onClick={() => navigate('/admin/empresas')}>
          Cancelar
        </Boton>
        <Boton type="submit" cargando={crear.isPending}>
          Crear empresa
        </Boton>
      </BarraAcciones>
      {creada && <PasswordTemporalModal email={creada.email} password={creada.password} onCerrar={() => navigate(`/admin/empresas/${creada.empresaId}`, { replace: true })} />}
    </form>
  );
}
