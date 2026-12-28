import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Camera, LoaderCircle } from 'lucide-react';
import { achicarFoto, subirFoto } from '@/lib/fotos';
import { toast } from '@/lib/toasts';
import type { Material } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';

type Tamano = 'chica' | 'grande';
const CLASE_TAMANO: Record<Tamano, string> = { chica: 'h-10 w-10', grande: 'h-20 w-20' };

/** La foto de un material (traída con la sesión). Se guarda en caché por fecha: al cambiarla, se trae de nuevo. */
function useFotoMaterial(material: Pick<Material, 'id' | 'fotoActualizada'> | null | undefined) {
  const { imagen } = useApi();
  return useQuery({
    queryKey: ['foto-material', material?.id, material?.fotoActualizada],
    queryFn: () => imagen(`/materiales/${material!.id}/foto`),
    enabled: Boolean(material?.id && material.fotoActualizada),
    staleTime: Infinity,
    gcTime: 30 * 60_000,
  });
}

/**
 * Cuadrado con la foto del material. Tocándolo se elige otra (cámara o galería en el celular). Sin
 * material (alta), la foto queda pendiente y se sube al guardarlo.
 */
export function FotoMaterial({
  material,
  tamano = 'chica',
  pendiente,
  onPendiente,
  onSubida,
}: {
  material: Material | null;
  tamano?: Tamano;
  pendiente?: File | null;
  onPendiente?: (f: File | null) => void;
  /** Con la fecha de la foto nueva, para quien muestra el material fuera del catálogo (el modal). */
  onSubida?: (fotoActualizada: string | null) => void;
}) {
  const { subir } = useApi();
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [achicando, setAchicando] = useState(false);
  const foto = useFotoMaterial(material);
  const local = useUrlLocal(pendiente);
  const url = local ?? foto.data ?? null;

  const guardar = useMutation({
    meta: { exito: 'Foto guardada.', error: 'No se pudo guardar la foto.' },
    mutationFn: (archivo: File) => subirFoto(subir, material!.id, archivo),
    onSuccess: (r) => {
      onSubida?.(r.fotoActualizada);
      void queryClient.invalidateQueries({ queryKey: ['materiales'] });
    },
  });

  async function elegir(e: ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;
    setAchicando(true);
    try {
      const chica = await achicarFoto(archivo);
      if (material) guardar.mutate(chica);
      else onPendiente?.(chica);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo leer la foto.');
    } finally {
      setAchicando(false);
    }
  }

  const ocupado = achicando || guardar.isPending || foto.isFetching;
  const etiqueta = url ? 'Cambiar foto' : 'Agregar foto';
  return (
    <>
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={achicando || guardar.isPending}
        aria-label={etiqueta}
        data-tooltip={etiqueta}
        className={`${CLASE_TAMANO[tamano]} relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-fk border bg-fk-blanco text-fk-gris-texto transition-colors hover:bg-fk-niebla ${
          url ? 'border-fk-borde' : 'border-dashed border-fk-borde'
        }`}
      >
        {url ? <img src={url} alt="" className="h-full w-full object-contain" /> : !ocupado && <Camera className={tamano === 'grande' ? 'h-6 w-6' : 'h-4 w-4'} strokeWidth={1.75} aria-hidden />}
        {ocupado && <LoaderCircle className="absolute h-4 w-4 animate-spin text-fk-fiordo" strokeWidth={2} aria-hidden />}
      </button>
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => void elegir(e)} />
    </>
  );
}

/** Vista previa de una foto que todavía no se subió. */
function useUrlLocal(archivo: File | null | undefined) {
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
