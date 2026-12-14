import { siglasDe } from '../catalogo/partidos'
import { integrarBloques, porcentajesDe } from '../catalogo/rentabilidad'
import { accionAfirmativaEfectiva, esMujer } from '../genero'
import { CRITERIOS_LEY, type Criterios } from './criterios'
import { aplicanBloques } from './elegibilidad'
import { repartirConvenio } from './convenio'
import { posicionesBlindadasSegun } from './holgura'
import type {
  AccionAfirmativa,
  DistritoActivo,
  DistritoEvaluado,
  EstadoSimulacion,
  IdPartido,
  Postulacion,
  TokenFormula,
} from '../types'

// ─── Decisiones individuales fuera del convenio ─────────────────────────────

/**
 * La fórmula que un integrante puso en un distrito fuera del convenio.
 *
 * `null` tanto si no ha puesto ninguna como si declinó postular: en las dos
 * situaciones no hay candidatura que evaluar, y quien necesita distinguirlas
 * pregunta por `declinaPostular`.
 */
export function formulaIndividualDe(
  postulacion: Postulacion,
  partido: IdPartido,
): TokenFormula | null {
  if (postulacion.modo !== 'fuera') return null
  const decision = postulacion.formulas[partido]
  return decision && decision !== 'sin-postular' ? decision : null
}

/** Si el integrante declaró que no postula en este distrito (artículo 27). */
export function declinaPostular(postulacion: Postulacion, partido: IdPartido): boolean {
  return postulacion.modo === 'fuera' && postulacion.formulas[partido] === 'sin-postular'
}

/** Todas las fórmulas que hay en un distrito, sea cual sea su modo. */
export function formulasEnDistrito(postulacion: Postulacion): TokenFormula[] {
  if (postulacion.modo === 'convenio') return postulacion.formula ? [postulacion.formula] : []
  if (postulacion.modo === 'fuera') {
    return Object.values(postulacion.formulas).filter(
      (d): d is TokenFormula => Boolean(d) && d !== 'sin-postular',
    )
  }
  return []
}

// ─── Proyección de ámbitos ──────────────────────────────────────────────────

/**
 * Qué clase de reglas corre un ámbito.
 *
 * - `tablero`: un conjunto con bloques propios. Le tocan las reglas que dependen
 *   de dónde cae cada distrito —bloques, liderazgo, blindaje, cuota indígena—.
 *   Hay uno para el convenio y uno por cada partido que postula fuera de él, y
 *   **no se acumulan entre sí**: es el artículo 28.8 de los Lineamientos.
 * - `consolidado`: las candidaturas de un partido, dentro y fuera del convenio.
 *   En coalición parcial o flexible son las que sigló más las que postula por su
 *   cuenta (artículo 20.2.II); en candidatura común, **todas** las candidaturas
 *   comunes más las que postula por su cuenta (artículo 20.3). Le toca la
 *   paridad general, que el artículo 20 exige medir sobre ese universo
 *   unificado. No tiene bloques propios: sus distritos conservan los del tablero
 *   del que vienen, porque acumularlos sería justo lo que el 28.8 prohíbe.
 *
 *   En coalición total **no existe**: el 20.2.I verifica la paridad
 *   «exclusivamente» sobre el conjunto, así que no hay registro por partido que
 *   medir ni que mostrar. Cómo se repartan los géneros en el siglado es un
 *   acuerdo interno de la coalición, ajeno al Instituto.
 *
 * Ojo con la diferencia entre este ámbito y la *huella de participación* que
 * mide el umbral de RP: el consolidado cuenta lo siglado, la huella cuenta todo
 * el convenio. Postular no es siglar.
 */
export type TipoAmbito = 'tablero' | 'consolidado'

export interface Ambito {
  /** Texto que identifica el ámbito en el dictamen. */
  etiqueta: string
  tipo: TipoAmbito
  /** `null` solo en el tablero del convenio de una alianza. */
  partido: IdPartido | null
  /** Un tablero de distritos que el partido postula fuera del convenio. */
  fuera: boolean
  /**
   * Si este ámbito responde por su propio cincuenta por ciento de mujeres.
   *
   * No todos lo hacen, y el artículo 20 lo reparte de forma distinta según la
   * figura:
   *
   * - **Partido solo:** su registro, que son los quince (artículo 23.1).
   * - **Convenio de una alianza:** siempre. En coalición total «el resultado
   *   final de la coalición» debe garantizar el 50%; en parcial o flexible «el
   *   convenio deberá ser paritario en el total de los distritos que abarque»;
   *   en candidatura común se exige «sobre el total de las candidaturas
   *   postuladas de forma conjunta».
   * - **Integrante de una coalición total:** no tiene ámbito propio. El 20.2 dice
   *   que ahí la paridad se verifica «exclusivamente» sobre el conjunto y que los
   *   partidos «podrán distribuir los géneros libremente» en los distritos que
   *   siglen. Ver `Ambito.coalicionTotal`.
   * - **Integrante de una coalición parcial o flexible:** sí, sobre su registro
   *   consolidado: lo que sigla más lo que postula por su cuenta.
   * - **Integrante de una candidatura común:** sí, sin importar el alcance del
   *   convenio, pero sobre **todas** las candidaturas comunes más lo que postula
   *   por su cuenta. Ver `candidaturaComun`.
   *
   * Los tableros de distritos fuera del convenio nunca lo hacen por su cuenta:
   * sus fórmulas se cuentan dentro del consolidado del partido.
   */
  paridadPropia: boolean
  /**
   * Solo en el registro consolidado de un integrante de candidatura común: de
   * cuántos distritos propios se compone, además de las candidaturas comunes.
   *
   * Existe porque en candidatura común el convenio **no se reparte entre los
   * partidos**. El artículo 20.3 manda a cada uno sumar «estos espacios» —las
   * candidaturas postuladas de forma conjunta— a sus postulaciones individuales,
   * mientras que el 20.2 manda al integrante de una coalición sumar solo las que
   * «le correspondan». Y el artículo 5, fracción 5, define la candidatura común
   * como postular a la misma fórmula: cada integrante postula todas. El siglado
   * del convenio dice qué partido propone cada candidatura, no a quién se le
   * cuenta para la paridad.
   *
   * Con `propias: 0` el registro coincide con el convenio y su paridad da el
   * mismo resultado. **No es una exención** como la de la coalición total: el
   * 20.3 sigue exigiéndola, solo que no puede discrepar de la del convenio. La
   * regla lo dice en el mensaje para que no se lea como un error duplicado.
   */
  candidaturaComun?: { propias: number }
  /**
   * Si a este ámbito le aplican los bloques de competitividad.
   *
   * Falso por dos motivos distintos que conviene no confundir. Por derecho: el
   * artículo 23.2 exime a los partidos locales y a los nacionales de nuevo
   * registro, y el 29.2 lo repite para los locales. Por aritmética: ningún
   * integrante compitió en 2023-2024, así que no hay porcentaje con el que
   * ordenar. En los dos casos el tablero se presenta en orden ascendente de
   * distrito y no corren las cuatro reglas que cuelgan de la geometría.
   */
  conBloques: boolean
  /**
   * Solo en el tablero del convenio de una coalición total.
   *
   * Su paridad es la única que se mide, y cuenta para todos los integrantes: no
   * hay registro por partido (artículo 20.2.I). De aquí sale también el
   * encabezado de la Lista "A" de cada integrante, que mira la mayoría relativa
   * de la coalición completa y no lo que cada uno sigló.
   */
  coalicionTotal?: true
  /**
   * Cómo se reparte la medida de personas jóvenes en una alianza (artículo
   * 54.2). Ausente en un partido que compite solo, que la cumple en su tablero.
   */
  joven?: JovenEnAlianza
  distritos: readonly DistritoEvaluado[]
}

/**
 * La medida joven de una alianza, vista desde cada tablero.
 *
 * El artículo 54.2 la tiene por cumplida para **todos** los integrantes si la
 * fórmula va dentro del convenio. Si no va, cada integrante debe postularla en
 * sus registros fuera del convenio. Las dos mitades obligan a mirar un tablero
 * desde el otro, y por eso el dato viaja en el ámbito:
 *
 * - En el **convenio**, qué integrantes no tienen registros fuera. Para ellos el
 *   convenio es el único sitio donde cumplir, y lo obligan a llevar la fórmula.
 *   En coalición total son todos.
 * - En cada **tablero individual**, si el convenio ya la lleva. Si la lleva, el
 *   tablero no debe nada; si no, debe una.
 */
export type JovenEnAlianza =
  | {
      lugar: 'convenio'
      sinRegistrosFuera: readonly IdPartido[]
      /** Si algún integrante tiene distritos fuera del convenio. */
      hayRegistrosFuera: boolean
    }
  | { lugar: 'fuera'; cubiertaPorConvenio: boolean }

/**
 * Arma un tablero: aísla los distritos indicados, los ordena por el porcentaje
 * de quien los postula y les asigna posiciones y bloques **propios**.
 *
 * Es el artículo 27. Un partido que se queda con siete distritos fuera del
 * convenio no los evalúa en las posiciones 9 a 15 de su ranking de quince: los
 * renumera del 1 al 7 y los reparte en tres bloques de 3, 2 y 2.
 *
 * Aquí entran los criterios, y es el único sitio donde lo hacen: qué posiciones
 * cierra el artículo 28.2 depende de cómo se lea el punto V del artículo 27, y
 * de esa marca cuelgan después el rebote del arrastre y cuatro reglas.
 */
function proyectarTablero(
  distritos: readonly DistritoActivo[],
  integrantes: readonly IdPartido[],
  formulaDe: (distrito: DistritoActivo) => TokenFormula | null,
  criterios: Criterios,
): DistritoEvaluado[] {
  const porId = new Map(distritos.map((d) => [d.id_distrito, d]))
  // La exención del 23.2 es de cada partido. Una alianza no es ninguno de los
  // tres supuestos que enumera, así que su convenio conserva los bloques aunque
  // incluya a un partido exento; lo que decide entonces es si queda algún
  // porcentaje con el que ordenar, y de eso se encarga `integrarBloques`.
  const exento = integrantes.length === 1 && !aplicanBloques(integrantes[0])
  const competitividades = integrarBloques(
    porcentajesDe(integrantes, [...porId.keys()]),
    !exento,
  )
  const sinBloques = competitividades.every((c) => c.bloque === null)
  const blindadas = sinBloques
    ? new Set<number>()
    : new Set(posicionesBlindadasSegun(competitividades.length, criterios))

  return competitividades.map((comp) => {
    const distrito = porId.get(comp.id_distrito)!
    return {
      id_distrito: distrito.id_distrito,
      numero_romano: distrito.numero_romano,
      cabecera: distrito.cabecera,
      mayoria_indigena: distrito.mayoria_indigena,
      porcentaje: comp.porcentaje,
      posicion_rentabilidad: comp.posicion_rentabilidad,
      bloque: comp.bloque,
      esBlindada: blindadas.has(comp.posicion_rentabilidad),
      siglado: distrito.postulacion.modo === 'convenio' ? distrito.postulacion.partido : null,
      formula_asignada: formulaDe(distrito),
    }
  })
}

/** Si la proyección llegó a repartir bloques. Ver `Ambito.conBloques`. */
function conBloques(distritos: readonly DistritoEvaluado[]): boolean {
  return distritos.some((d) => d.bloque !== null)
}

function enConvenio(distritos: readonly DistritoActivo[], partido?: IdPartido): DistritoActivo[] {
  return distritos.filter(
    (d) =>
      d.postulacion.modo === 'convenio' && (!partido || d.postulacion.partido === partido),
  )
}

/**
 * Los distritos que la coalición dejó fuera del convenio.
 *
 * Con `partido`, solo aquellos en los que ese integrante sí postula. Un distrito
 * fuera del convenio es una decisión de cada quien: en una coalición parcial o
 * flexible es justo donde un partido puede quedarse sin contender, y el artículo
 * 27 integra los bloques con los distritos en los que **sí** se postula.
 */
function fueraDelConvenio(
  distritos: readonly DistritoActivo[],
  partido?: IdPartido,
): DistritoActivo[] {
  return distritos.filter(
    (d) =>
      d.postulacion.modo === 'fuera' &&
      (partido === undefined || !declinaPostular(d.postulacion, partido)),
  )
}

function formulaEnConvenio(distrito: DistritoActivo): TokenFormula | null {
  return distrito.postulacion.modo === 'convenio' ? distrito.postulacion.formula : null
}

function formulaIndividual(partido: IdPartido) {
  return (distrito: DistritoActivo): TokenFormula | null =>
    formulaIndividualDe(distrito.postulacion, partido)
}

function etiquetaAlianza(estado: EstadoSimulacion): string {
  const { postulante } = estado
  const siglas = postulante.integrantes.map(siglasDe)
  return siglas.length === 1 ? siglas[0] : `${postulante.modalidad} ${siglas.join('-')}`
}

/**
 * Ámbitos de evaluación de un estado.
 *
 * Un partido que compite solo produce dos: su tablero y su registro. La
 * separación parece redundante ahí, pero es la misma que en coalición y evita
 * que el dictamen mezcle "dónde están colocadas las mujeres" con "cuántas se
 * registraron", que son preguntas distintas.
 *
 * Los criterios llegan aquí con la lectura de la ley por omisión, como en toda
 * regla del motor. Quien ya los tenga en la mano debe pasarlos: dos proyecciones
 * del mismo tablero con criterios distintos marcarían distintas las posiciones
 * que el artículo 28.2 cierra, y la pantalla acabaría pintando cerrado un
 * distrito que el dictamen tiene por abierto.
 */
export function ambitosDe(
  estado: EstadoSimulacion,
  criterios: Criterios = CRITERIOS_LEY,
): Ambito[] {
  const { postulante, distritos } = estado
  const solo = postulante.integrantes.length === 1
  const alianza = etiquetaAlianza(estado)

  // Coalición total: el convenio abarca los quince distritos. Es el único
  // supuesto en que el artículo 20.2 mide la paridad solo sobre el conjunto, así
  // que no se proyecta registro por partido. La clase sale de `repartirConvenio`,
  // la misma que ve la Fase 1: contar solo los distritos fuera del convenio daba
  // por total una coalición con distritos aún sin decidir. La candidatura común
  // no entra: el 20.3 exige las dos, la del convenio y la de cada partido, sin
  // importar el alcance.
  const coalicionTotal =
    !solo && postulante.modalidad === 'Coalición' && repartirConvenio(estado).clase === 'Total'
  const candidaturaComun = postulante.modalidad === 'Candidatura Común'

  const tableroDelConvenio = proyectarTablero(
    enConvenio(distritos),
    postulante.integrantes,
    formulaEnConvenio,
    criterios,
  )

  // Los tableros individuales se proyectan antes que el convenio porque la
  // medida joven del convenio depende de quién tiene registros fuera de él.
  // Los suyos, no los de la coalición: los distritos que este integrante no
  // declinó. Sin ninguno no hay tablero individual que evaluar.
  const propios = new Map(
    postulante.integrantes.map((partido) => {
      const suyos = fueraDelConvenio(distritos, partido)
      const propio = suyos.length
        ? proyectarTablero(suyos, [partido], formulaIndividual(partido), criterios)
        : []
      return [partido, propio] as const
    }),
  )
  const jovenEnConvenio = tableroDelConvenio.some(
    (d) => d.formula_asignada !== null && esFormulaJoven(d.formula_asignada),
  )

  const ambitos: Ambito[] = [
    {
      etiqueta: alianza,
      tipo: 'tablero',
      partido: solo ? postulante.integrantes[0] : null,
      fuera: false,
      paridadPropia: !solo,
      conBloques: conBloques(tableroDelConvenio),
      ...(coalicionTotal ? { coalicionTotal: true as const } : {}),
      ...(solo
        ? {}
        : {
            joven: {
              lugar: 'convenio' as const,
              sinRegistrosFuera: postulante.integrantes.filter(
                (partido) => propios.get(partido)!.length === 0,
              ),
              hayRegistrosFuera: [...propios.values()].some((p) => p.length > 0),
            },
          }),
      distritos: tableroDelConvenio,
    },
  ]

  for (const partido of postulante.integrantes) {
    const propio = propios.get(partido)!
    if (propio.length > 0) {
      ambitos.push({
        etiqueta: `${siglasDe(partido)}: postulaciones en lo individual`,
        tipo: 'tablero',
        partido,
        fuera: true,
        paridadPropia: false,
        conBloques: conBloques(propio),
        joven: { lugar: 'fuera', cubiertaPorConvenio: jovenEnConvenio },
        distritos: propio,
      })
    }

    // En coalición total la paridad vive solo en el convenio: ver
    // `Ambito.coalicionTotal`.
    if (coalicionTotal) continue

    // Lo que el partido carga del convenio. En coalición, lo que sigla; en
    // candidatura común, el convenio entero. Ver `Ambito.candidaturaComun`.
    const delConvenio = candidaturaComun
      ? tableroDelConvenio
      : proyectarTablero(
          enConvenio(distritos, partido),
          postulante.integrantes,
          formulaEnConvenio,
          criterios,
        )
    ambitos.push({
      etiqueta: `${siglasDe(partido)}: paridad global`,
      tipo: 'consolidado',
      partido,
      fuera: false,
      paridadPropia: true,
      ...(candidaturaComun ? { candidaturaComun: { propias: propio.length } } : {}),
      conBloques: false,
      distritos: [...delConvenio, ...propio],
    })
  }

  return ambitos
}

// ─── Conteos ────────────────────────────────────────────────────────────────

export interface ConteoGenero {
  mujeres: number
  hombres: number
  asignadas: number
  sinAsignar: number
  total: number
}

/**
 * Cuenta por el género de la persona propietaria, que es quien encabeza la
 * fórmula. Los perfiles no binarios se cuentan como hombres.
 */
export function conteoGenero(distritos: readonly DistritoEvaluado[]): ConteoGenero {
  let mujeres = 0
  let hombres = 0
  for (const distrito of distritos) {
    const formula = distrito.formula_asignada
    if (!formula) continue
    if (esMujer(formula.propietario)) mujeres += 1
    else hombres += 1
  }
  const asignadas = mujeres + hombres
  return {
    mujeres,
    hombres,
    asignadas,
    sinAsignar: distritos.length - asignadas,
    total: distritos.length,
  }
}

export function distritoEnPosicion(
  distritos: readonly DistritoEvaluado[],
  posicion: number,
): DistritoEvaluado | undefined {
  return distritos.find((d) => d.posicion_rentabilidad === posicion)
}

// ─── Predicados de fórmula ──────────────────────────────────────────────────

/**
 * ¿Alcanza a esta fórmula la prohibición del artículo 28.2?
 *
 * Bajo la lectura de la ley basta con que **haya una mujer** en la fórmula, sea
 * propietaria o suplente: el 28.2 prohíbe «candidaturas del género femenino» sin
 * distinguir el cargo, y una suplente es una candidata registrada como tal.
 *
 * Es lo único que este criterio cambia. Los conteos de paridad siguen mirando a
 * quien encabeza, aquí y en todas las demás reglas.
 *
 * Vive con los demás predicados de fórmula y no junto a la regla que lo usa
 * porque lo consultan las dos puertas —el rebote del arrastre en `token.ts` y el
 * dictamen en `mr.ts`—, y esos dos módulos ya se importan en un sentido.
 */
export function alcanzaProhibicion(formula: TokenFormula, criterios: Criterios): boolean {
  if (esMujer(formula.propietario)) return true
  return criterios.alcanceMenorVotacion === 'candidatura' && esMujer(formula.suplente)
}

/** Ambos integrantes de hasta 30 años cumplidos al día de la elección. */
export function esFormulaJoven(formula: TokenFormula): boolean {
  return formula.propietario.esJoven && formula.suplente.esJoven
}

/**
 * Acción afirmativa que la fórmula acredita, o `null` si no acredita ninguna.
 *
 * Exige que ambos integrantes pertenezcan al mismo grupo. Usa la acción
 * afirmativa *efectiva*, por lo que una fórmula de dos personas no binarias
 * acredita diversidad sexual sin haberlo declarado.
 */
export function accionAfirmativaAcreditada(formula: TokenFormula): AccionAfirmativa | null {
  const propietario = accionAfirmativaEfectiva(formula.propietario)
  const suplente = accionAfirmativaEfectiva(formula.suplente)
  if (propietario === 'Ninguna') return null
  return propietario === suplente ? propietario : null
}

export function acreditaIndigena(formula: TokenFormula): boolean {
  return accionAfirmativaAcreditada(formula) === 'Indígena'
}

/**
 * Mínimo de fórmulas encabezadas por mujeres para alcanzar el 50%.
 *
 * Vive en `holgura.ts`, junto al cálculo de cuántas caben, y se reexporta aquí
 * porque es donde el resto del motor lo ha buscado siempre. Ahí tiene que estar
 * para que `holgura` no dependa de este archivo: la proyección de ámbitos va a
 * preguntarle qué posiciones cierra el artículo 28.2, y la dependencia solo
 * puede correr en un sentido.
 */
export { minimoMujeres, rangoParidad, rotuloMargen, type RangoParidad } from './holgura'
