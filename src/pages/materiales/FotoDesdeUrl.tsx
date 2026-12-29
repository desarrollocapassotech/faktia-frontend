import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Boton, Campo, Entrada } from '@/components/ui';
import { achicarFoto } from '@/lib/fotos';
import { useApi } from '@/lib/useApi';

/**
 * Foto desde una dirección web: el servidor trae la imagen, se ve antes de usarla y se guarda achicada
 * (la imagen, no la dirección: así no se pierde si la página la borra).
 */
export function FotoDesdeUrl({ onUsar, usando, onCerrar }: { onUsar: (foto: File) => void; usando?: boolean; onCerrar: () => void }) {
  const { traerArchivoPost } = useApi();
  const [url, setUrl] = useState('');
  const traer = useMutation({
    meta: { error: false },
    mutationFn: async () => achicarFoto(await traerArchivoPost('/materiales/foto-desde-url', { url: url.trim() }, 'foto')),
  });
  const previa = useUrlDe(traer.data);
  const error = traer.error instanceof Error ? traer.error.message : null;
  return (
    <div className="grid gap-3 rounded-fk border border-fk-borde bg-fk-blanco-roto p-3">
      <Campo etiqueta="Dirección de la imagen" error={error}>
        <div className="flex gap-2">
          <Entrada
            type="url"
            inputMode="url"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              traer.reset();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (url.trim()) traer.mutate();
              }
            }}
            placeholder="https://…"
            maxLength={2000}
            autoFocus
            className="min-w-0 flex-1"
          />
          <Boton variante="terciario" onClick={() => url.trim() && traer.mutate()} cargando={traer.isPending}>
            Ver
          </Boton>
        </div>
      </Campo>
      {previa && (
        <div className="flex items-center gap-3">
          <img src={previa} alt="Vista previa" className="h-20 w-20 shrink-0 rounded-fk border border-fk-borde bg-fk-blanco object-contain" />
          <div className="flex flex-wrap gap-2">
            <Boton variante="secundario" onClick={() => traer.data && onUsar(traer.data)} cargando={usando}>
              Usar esta foto
            </Boton>
            <Boton variante="fantasma" onClick={onCerrar}>
              Descartar
            </Boton>
          </div>
        </div>
      )}
    </div>
  );
}

function useUrlDe(archivo: File | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!archivo) {
      setUrl(null);
      return;
    }
    const u = URL.createObjectURL(archivo);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [archivo]);
  return url;
}
