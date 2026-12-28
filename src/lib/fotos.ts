import type { useApi } from './useApi';

/**
 * Achica una foto (del celular o de la compu) a JPG de hasta `lado` px por lado, con fondo blanco
 * (los PNG transparentes no quedan negros). Así pesa pocos KB y se sube rápido.
 */
export async function achicarFoto(archivo: File, lado = 480): Promise<File> {
  const imagen = await abrir(archivo);
  const escala = Math.min(1, lado / Math.max(imagen.width, imagen.height));
  const ancho = Math.max(1, Math.round(imagen.width * escala));
  const alto = Math.max(1, Math.round(imagen.height * escala));
  const canvas = document.createElement('canvas');
  canvas.width = ancho;
  canvas.height = alto;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo leer la foto.');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, ancho, alto);
  ctx.drawImage(imagen, 0, 0, ancho, alto);
  if ('close' in imagen) imagen.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82));
  if (!blob) throw new Error('No se pudo leer la foto.');
  return new File([blob], 'foto.jpg', { type: 'image/jpeg' });
}

async function abrir(archivo: File): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(archivo); // respeta la orientación de las fotos del celular
  } catch {
    const url = URL.createObjectURL(archivo);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } catch {
      throw new Error('No se pudo leer la foto. Probá con una JPG o PNG.');
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

type Subir = ReturnType<typeof useApi>['subir'];

/** Sube (o reemplaza) la foto de un material del catálogo. */
export const subirFoto = (subir: Subir, id: string, archivo: File) => subir<{ id: string; fotoActualizada: string | null }>(`/materiales/${id}/foto`, 'foto', archivo);
