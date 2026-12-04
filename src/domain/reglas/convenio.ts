import { siglasDe } from '../catalogo/partidos'
import { TOTAL_DISTRITOS } from '../catalogo/rentabilidad'
import type { EstadoSimulacion, Postulante, ResultadoRegla } from '../types'
import { FUNDAMENTOS } from './fundamentos'
import { concuerda, plural } from '../texto'

/**
 * Cuántos distritos debe abarcar el convenio para cada clase de coalición.
 *
 * Artículo 9.1 de los Lineamientos: la parcial abarca al menos el cincuenta por
 * ciento y la flexible al menos el veinticinco. Artículo 9.3: cuando el cálculo
 * del porcentaje da un número fraccionado, se toma el entero siguiente. Sobre
 * quince distritos eso da 8 y 4, que es lo que `Math.ceil` produce.
 */
export const MINIMO_PARCIAL = Math.ceil(TOTAL_DISTRITOS / 2)
export const MINIMO_FLEXIBLE = Math.ceil(TOTAL_DISTRITOS / 4)

export type ClaseConvenio = 'Total' | 'Parcial' | 'Flexible' | 'Insuficiente'

/**
 * La clase del convenio según cuántos distritos abarca.
 *
 * Cada figura tiene su escala:
 *
 * - **Coalición** — la del artículo 9.1: total con los quince, parcial desde la
 *   mitad, flexible desde la cuarta parte, y por debajo no hay coalición que
 *   registrar.
 * - **Candidatura común** — total con los quince y parcial con menos. No tiene
 *   clase flexible ni mínimo de distritos: el artículo 9 es de coaliciones, y
 *   aplicárselo la marcaba como insuficiente donde nada lo exige.
 */
export function claseDeConvenio(
  siglados: number,
  modalidad: Postulante['modalidad'],
): ClaseConvenio {
  if (siglados === TOTAL_DISTRITOS) return 'Total'
  if (modalidad === 'Candidatura Común') return 'Parcial'
  if (siglados >= MINIMO_PARCIAL) return 'Parcial'
  if (siglados >= MINIMO_FLEXIBLE) return 'Flexible'
  return 'Insuficiente'
}

export interface ReparticionConvenio {
  /** Distritos del convenio donde se postula. */
  siglados: number
  /**
   * Distritos que el convenio abarca pero donde la alianza no postula. Cuentan
   * para la clase y no para nada más; ver `Postulacion`.
   */
  sinPostularEnConvenio: number
  fuera: number
  sinDecidir: number
  /** Distritos donde no se postula: no son un pendiente, son una decisión. */
  sinPostular: number
  clase: ClaseConvenio
}

export function repartirConvenio(estado: EstadoSimulacion): ReparticionConvenio {
  let siglados = 0
  let sinPostularEnConvenio = 0
  let fuera = 0
  let sinDecidir = 0
  let sinPostular = 0
  for (const distrito of estado.distritos) {
    const { modo } = distrito.postulacion
    if (modo === 'convenio') siglados += 1
    else if (modo === 'convenio-sin-postular') sinPostularEnConvenio += 1
    else if (modo === 'fuera') fuera += 1
    else if (modo === 'sin-postular') sinPostular += 1
    else sinDecidir += 1
  }
  return {
    siglados,
    sinPostularEnConvenio,
    fuera,
    sinDecidir,
    sinPostular,
    // La clase la decide lo que el convenio abarca, se postule o no: una alianza
    // acordada como total lo sigue siendo aunque no postule en algún distrito.
    clase: claseDeConvenio(siglados + sinPostularEnConvenio, estado.postulante.modalidad),
  }
}

/**
 * Integración del convenio.
 *
 * Solo aplica a una alianza. Mientras queden distritos sin decidir la
 * postulación está incompleta —y ningún tablero los está evaluando, así que
 * pasarían inadvertidos—; por debajo del mínimo flexible ya no hay coalición que
 * registrar. La candidatura común no tiene ese mínimo; ver `claseDeConvenio`.
 */
export function integracionDelConvenio(estado: EstadoSimulacion): ResultadoRegla | null {
  if (estado.postulante.integrantes.length === 1) return null
  const { siglados, sinPostularEnConvenio, fuera, sinDecidir, clase } = repartirConvenio(estado)
  const abarcados = siglados + sinPostularEnConvenio
  const alcance = `${estado.postulante.modalidad} ${estado.postulante.integrantes.map(siglasDe).join('-')}`
  const base = {
    regla: 'Integración del convenio',
    ambito: 'MR' as const,
    alcance,
    fundamento_legal: FUNDAMENTOS.convenio,
  }

  if (sinDecidir > 0) {
    return {
      ...base,
      cumple: false,
      gravedad: 'por-completar',
      mensaje: `${concuerda(sinDecidir, 'Falta', 'Faltan')} ${plural(sinDecidir, 'distrito', 'distritos')} por decidir. Cada distrito va siglado a un partido del convenio o queda fuera de él, para que cada integrante lo postule por su cuenta.`,
    }
  }
  if (clase === 'Insuficiente') {
    return {
      ...base,
      cumple: false,
      gravedad: 'sustitucion',
      mensaje: `El convenio abarca ${plural(abarcados, 'distrito', 'distritos')}. Una coalición flexible requiere cuando menos ${MINIMO_FLEXIBLE}. Por debajo de ese mínimo no hay coalición que registrar.`,
    }
  }
  return {
    ...base,
    cumple: true,
    mensaje: `${estado.postulante.modalidad} ${clase}. ${plural(abarcados, 'distrito', 'distritos')} en convenio y ${fuera} fuera de él, que cada integrante postula por su cuenta.${
      sinPostularEnConvenio > 0
        ? ` En ${plural(sinPostularEnConvenio, 'distrito', 'distritos')} del convenio no se postula.`
        : ''
    }`,
  }
}
