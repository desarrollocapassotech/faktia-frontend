import { matchPath } from 'react-router-dom';
import { GUIAS_CAJA, GUIAS_MODALES_CAJA } from './caja';
import { GUIAS_COBRANZAS } from './cobranzas';
import { GUIAS_CONFIGURACION } from './configuracion';
import { GUIAS_ADMIN, GUIAS_INICIO } from './inicio';
import { GUIAS_MODALES } from './modales';
import { GUIAS_TRABAJO } from './trabajo';
import type { GuiaModal, GuiaPantalla } from './tipos';

// El orden importa: gana la primera que coincide ("/clientes/nuevo" antes que "/clientes/:id").
const GUIAS: GuiaPantalla[] = [...GUIAS_INICIO, ...GUIAS_CAJA, ...GUIAS_TRABAJO, ...GUIAS_COBRANZAS, ...GUIAS_CONFIGURACION, ...GUIAS_ADMIN];

/** La guía de lo que se está viendo en esa ruta (mira la pestaña o el paso que está en pantalla). */
export function guiaDePantalla(pathname: string): GuiaPantalla | null {
  return GUIAS.find((g) => matchPath(g.ruta, pathname) && (!g.cuando || g.cuando())) ?? null;
}

export function guiaDeModal(titulo: string): GuiaModal | null {
  return [...GUIAS_MODALES, ...GUIAS_MODALES_CAJA].find((g) => g.modal.test(titulo)) ?? null;
}
