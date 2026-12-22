import type { Bloque, Competitividad, DistritoActivo, IdPartido, Postulante } from '../types'
import { DISTRITOS } from './distritos'
import { PARTIDOS } from './partidos'
import { VOTACION } from './votacion'

export const TOTAL_DISTRITOS = 15

/**
 * Los once distritos que el artículo 75.1.I exige para acceder a RP.
 *
 * Se escribe aquí como número y no se importa de `reglas/mr.ts`, donde vive la
 * regla que lo exige: el catálogo no depende del motor, y al revés sí. Si uno
 * de los dos cambiara, `rentabilidad.test.ts` lo pone en evidencia.
 */
const MINIMO_PARA_RP = 11

export const BLOQUES: readonly Bloque[] = ['Alta', 'Media', 'Baja']

/**
 * Integración parcial de bloques: cuántos distritos toca a cada bloque en un
 * ámbito de `total`.
 *
 * Los tres bloques son forzosos aunque el total no sea divisible entre tres, y
 * el excedente lo absorben los primeros. Siete distritos dan 3-2-2; ocho, 3-3-2;
 * los quince del ámbito completo, 5-5-5.
 */
export function tamanosDeBloque(total: number): Record<Bloque, number> {
  const base = Math.floor(total / 3)
  const excedente = total % 3
  return {
    Alta: base + (excedente > 0 ? 1 : 0),
    Media: base + (excedente > 1 ? 1 : 0),
    Baja: base,
  }
}

/**
 * Si el ámbito alcanza a conformar los tres bloques de competitividad. Con uno
 * o dos distritos no: alguno queda vacío, y el artículo 27.1.II —«tres bloques
 * conformados por un número igual de distritos»— no se puede satisfacer.
 *
 * Importa porque el 28.4 y el 28.5 hablan de «los tres bloques que se
 * conformen». Donde no se conforman, no hay distribución entre bloques que
 * regular. Ver `mayoriaBloqueImpar` y `docs/decisiones.md`.
 */
export function conformaTresBloques(total: number): boolean {
  const tamanos = tamanosDeBloque(total)
  return BLOQUES.every((bloque) => tamanos[bloque] > 0)
}

export function bloqueDePosicion(posicion: number, total: number = TOTAL_DISTRITOS): Bloque {
  const { Alta, Media } = tamanosDeBloque(total)
  if (posicion <= Alta) return 'Alta'
  if (posicion <= Alta + Media) return 'Media'
  return 'Baja'
}

/**
 * Las posiciones de rentabilidad que abarca un bloque, o `null` si está vacío.
 *
 * En el tablero completo son los tercios de siempre —1-5, 6-10 y 11-15—, pero en
 * uno parcial dejan de serlo: once distritos se reparten 4-4-3, así que el
 * bloque Bajo empieza en la novena posición y no en la undécima. Quien mira la
 * pantalla no tiene por qué recalcularlo contando tarjetas.
 */
export function rangoDeBloque(bloque: Bloque, total: number): [number, number] | null {
  const tamanos = tamanosDeBloque(total)
  if (tamanos[bloque] === 0) return null
  const anteriores = BLOQUES.slice(0, BLOQUES.indexOf(bloque)).reduce(
    (suma, previo) => suma + tamanos[previo],
    0,
  )
  return [anteriores + 1, anteriores + tamanos[bloque]]
}

/** Primera posición de cada bloque: las que mira el liderazgo de bloque. */
export function posicionesCabezaDeBloque(total: number): number[] {
  const { Alta, Media } = tamanosDeBloque(total)
  return [1, Alta + 1, Alta + Media + 1].filter((posicion) => posicion <= total)
}

/**
 * Posiciones blindadas frente a fórmulas encabezadas por mujeres: las dos de
 * menor votación **del bloque Bajo**.
 *
 * Las dos condiciones importan y ninguna sobra. Que sean relativas al ámbito y
 * no las 14 y 15 absolutas evita que el blindaje desaparezca en los tableros
 * parciales. Que estén dentro del bloque Bajo evita lo contrario, que es peor:
 * en un tablero de dos distritos el reparto es 1-1-0, y «las dos últimas del
 * ámbito» serían las posiciones 1 y 2 —bloque Alto y Medio—, con lo que el
 * blindaje acabaría prohibiendo mujeres en la zona más rentable.
 *
 * Cuando el bloque Bajo queda vacío el blindaje es matemáticamente inoperante y
 * el ámbito admite mujeres en cualquiera de sus posiciones.
 */
export function posicionesBlindadas(total: number): number[] {
  const { Alta, Media, Baja } = tamanosDeBloque(total)
  if (Baja === 0) return []
  // Artículo 28.7: cuando los bloques se integran por dos distritos cada uno
  // —el reparto 2-2-2, que solo ocurre con seis—, la prohibición alcanza
  // únicamente **el último distrito** del último bloque, no los dos. Es el
  // único tamaño parcial que el reglamento resuelve de forma expresa, y cerrar
  // ahí las dos posiciones dejaba al bloque bajo sin lugar para ninguna mujer:
  // el ámbito admitía como máximo dos fórmulas encabezadas por mujeres cuando el
  // piso del cincuenta por ciento pide tres, y por tanto no tenía solución.
  if (Alta === 2 && Media === 2 && Baja === 2) return [total]
  // Con once distritos la prohibición alcanza solo al último, por acuerdo del
  // Consejo General. Once es el mínimo del artículo 75, numeral 1, fracción I
  // para tener derecho a la asignación de representación proporcional, y con
  // las dos posiciones cerradas ese tamaño no tenía salida: el reparto es 4-4-3,
  // el bloque bajo admite como máximo cinco fórmulas encabezadas por mujeres y
  // el piso del artículo 23.1 pide seis. Quien postulara el mínimo para acceder
  // a RP no podía cumplir. Cerrar solo la última abre el reparto 2-2-2, que es
  // el único que satisface las tres exigencias a la vez.
  //
  // Alcanza **solo a once**. Los tableros de 5, 7 y 8 siguen sin composición
  // válida y se siguen reportando como tales: el acuerdo se tomó para el tamaño
  // del umbral de RP, no como regla general sobre el 28.2. Ver
  // `docs/pendientes-juridicos.md`.
  if (total === MINIMO_PARA_RP) return [total]
  const primeraDeBaja = Alta + Media + 1
  const desde = Math.max(primeraDeBaja, total - 1)
  return Array.from({ length: total - desde + 1 }, (_, i) => desde + i)
}

export interface PorcentajeDistrital {
  id_distrito: number
  /** `null` si ningún integrante compitió ahí en 2023-2024. No es cero. */
  porcentaje: number | null
}

/** Evita que el ruido de punto flotante altere el orden al sumar porcentajes. */
function redondear(n: number): number {
  return Math.round(n * 1e4) / 1e4
}

const REGISTRADOS = new Set<number>(PARTIDOS.map((p) => p.id_partido))

/**
 * Porcentaje de votación que sustenta la competitividad del postulante en cada
 * distrito.
 *
 * Regla del Consejo General: siempre se parte del porcentaje **individual** del
 * PEL 2023-2024. Un partido que compite solo usa el suyo; una coalición o
 * candidatura común suma los de sus integrantes. Lo que cada partido hizo en
 * 2023-2024 (ir solo o aliado) no altera el cálculo, únicamente el fundamento
 * que se cita.
 *
 * `ids` acota el cálculo a un subconjunto de distritos, que es lo que necesita
 * un ámbito parcial: los que el convenio abarca, o los que un partido postula
 * por su cuenta.
 */
export function porcentajesDe(
  integrantes: readonly IdPartido[],
  ids?: readonly number[],
): PorcentajeDistrital[] {
  // Se parte de `null` en cada distrito del alcance, no de cero: un partido de
  // registro nuevo o local no compitió en 2023-2024, y cero afirmaría que esa
  // fue su votación válida emitida. La suma ignora el `null`, como `SUM`: una
  // alianza vale lo que aportan los integrantes que sí compitieron.
  const alcance = ids ?? DISTRITOS.map((d) => d.id_distrito)
  const acumulado = new Map<number, number | null>(alcance.map((id) => [id, null]))
  for (const registro of VOTACION) {
    if (!integrantes.includes(registro.partido)) continue
    if (!acumulado.has(registro.id_distrito)) continue
    acumulado.set(registro.id_distrito, (acumulado.get(registro.id_distrito) ?? 0) + registro.porcentaje)
  }
  return [...acumulado.entries()].map(([id_distrito, suma]) => ({
    id_distrito,
    porcentaje: suma === null ? null : redondear(suma),
  }))
}

/** Si el partido compitió en el PEL 2023-2024 y por tanto tiene competitividad propia. */
export function tieneHistorial(partido: IdPartido): boolean {
  return VOTACION.some((registro) => registro.partido === partido)
}

/**
 * Aísla un conjunto de distritos, lo ordena de mayor a menor porcentaje y le
 * asigna posiciones de rentabilidad y bloques **propios**.
 *
 * Es el artículo 27: los distritos de un ámbito parcial no heredan la posición
 * que tenían en el ranking de quince, se vuelven a numerar entre ellos. Los
 * empates se desempatan por número de distrito ascendente, para que el resultado
 * sea reproducible.
 */
export function integrarBloques(
  porcentajes: readonly PorcentajeDistrital[],
  conBloques = true,
): Competitividad[] {
  // Sin bloques no hay rentabilidad que ordenar, y tampoco la hay cuando ningún
  // integrante compitió: los quince distritos valen `null` y ordenarlos por
  // porcentaje sería inventar un ranking. En los dos casos manda el número de
  // distrito, ascendente.
  const hayPorcentajes = porcentajes.some((p) => p.porcentaje !== null)
  const porRentabilidad = conBloques && hayPorcentajes

  const ordenados = [...porcentajes].sort((a, b) =>
    porRentabilidad
      ? (b.porcentaje ?? -1) - (a.porcentaje ?? -1) || a.id_distrito - b.id_distrito
      : a.id_distrito - b.id_distrito,
  )
  return ordenados.map(({ id_distrito, porcentaje }, i) => ({
    id_distrito,
    porcentaje,
    posicion_rentabilidad: i + 1,
    bloque: porRentabilidad ? bloqueDePosicion(i + 1, ordenados.length) : null,
  }))
}

/** Los quince distritos del postulante, ordenados y repartidos en bloques. */
export function competitividad(postulante: Postulante): Competitividad[] {
  const { integrantes } = postulante
  if (integrantes.length === 0) {
    throw new Error('Un postulante requiere al menos un partido integrante')
  }
  const duplicados = integrantes.length !== new Set(integrantes).size
  if (duplicados) {
    throw new Error(`Partidos repetidos en el postulante: ${integrantes.join(', ')}`)
  }
  for (const partido of integrantes) {
    if (!REGISTRADOS.has(partido)) {
      throw new Error(`Partido ${partido} ausente del registro`)
    }
  }
  if (integrantes.length === 1 && postulante.modalidad !== 'Individual') {
    throw new Error(`La modalidad "${postulante.modalidad}" requiere al menos dos partidos`)
  }
  if (integrantes.length > 1 && postulante.modalidad === 'Individual') {
    throw new Error('La modalidad "Individual" admite un solo partido')
  }

  return integrarBloques(porcentajesDe(integrantes))
}

/**
 * Tablero inicial: los 15 distritos con su competitividad y sin asignaciones.
 * Ordenado por posición de rentabilidad, que es el orden en que se presentan
 * los bloques en la interfaz.
 *
 * Un partido que compite solo no negocia convenio: sus quince distritos nacen ya
 * atribuidos. Una alianza los estrena sin decidir, porque repartirlos —o dejarlos
 * fuera del convenio— es justamente el trabajo de la Fase 1.
 */
export function tableroInicial(postulante: Postulante): DistritoActivo[] {
  const porId = new Map(DISTRITOS.map((d) => [d.id_distrito, d]))
  return competitividad(postulante).map((comp) => {
    const distrito = porId.get(comp.id_distrito)
    if (!distrito) throw new Error(`Distrito ${comp.id_distrito} ausente del catálogo`)
    return {
      ...distrito,
      ...comp,
      postulacion:
        postulante.integrantes.length === 1
          ? { modo: 'convenio', partido: postulante.integrantes[0], formula: null }
          : { modo: 'sin-decidir' },
    }
  })
}

/**
 * Integrantes en orden de registro.
 *
 * El `id_partido` **es** el orden en que cada partido obtuvo su registro, así
 * que ordenar por él reproduce el orden oficial, sea cual sea el orden en que se
 * hayan elegido en pantalla.
 *
 * Se normaliza al construir el postulante y no al pintarlo. Con eso quedan
 * alineados de una sola vez el emblema del encabezado, el tinte de la franja,
 * las pestañas de tablero, las Listas "A" y las etiquetas de cada ámbito.
 * Ordenar en cada sitio garantizaría que algún día dos de ellos discreparan.
 */
export function ordenarPorRegistro(integrantes: readonly IdPartido[]): IdPartido[] {
  return [...integrantes].sort((a, b) => a - b)
}

export function individual(partido: IdPartido): Postulante {
  return { integrantes: [partido], modalidad: 'Individual' }
}

export function coalicion(...integrantes: IdPartido[]): Postulante {
  return { integrantes: ordenarPorRegistro(integrantes), modalidad: 'Coalición' }
}
