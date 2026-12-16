import { useState } from 'react';
import { Copy } from 'lucide-react';
import { AccionesModal, Aviso, Boton, Modal } from '@/components/ui';
import { toast } from '@/lib/toasts';

/**
 * Muestra una contraseña temporal recién generada. No se guarda en ningún lado: si se cierra sin
 * copiarla, hay que generar otra.
 */
export function PasswordTemporalModal({ email, password, onCerrar }: { email: string; password: string; onCerrar: () => void }) {
  const [copiada, setCopiada] = useState(false);
  async function copiar() {
    try {
      await navigator.clipboard.writeText(password);
      setCopiada(true);
      toast.exito('Contraseña copiada.');
    } catch {
      toast.error('No se pudo copiar: seleccionala y copiala a mano.');
    }
  }
  return (
    <Modal abierto titulo="Contraseña temporal" onCerrar={onCerrar}>
      <div className="space-y-4">
        <p className="text-sm text-fk-gris-texto">
          Pasásela a <strong className="text-fk-grafito">{email}</strong> por un canal seguro. Con ella entra y después la puede cambiar en su perfil.
        </p>
        <div className="flex items-center gap-2 rounded-fk border border-fk-borde bg-fk-blanco-roto p-3">
          <code className="min-w-0 flex-1 font-mono text-lg tracking-wider break-all select-all">{password}</code>
          <Boton variante="terciario" onClick={() => void copiar()} className="shrink-0">
            <Copy className="h-4 w-4" strokeWidth={1.75} aria-hidden />
            {copiada ? 'Copiada' : 'Copiar'}
          </Boton>
        </div>
        <Aviso tono="ambar">No se vuelve a mostrar. Si la perdés, generá otra desde el usuario.</Aviso>
        <AccionesModal>
          <Boton variante="secundario" onClick={onCerrar}>
            Listo
          </Boton>
        </AccionesModal>
      </div>
    </Modal>
  );
}
