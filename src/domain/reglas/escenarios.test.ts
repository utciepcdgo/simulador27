import { describe, expect, it } from 'vitest'
import { coalicion, individual, PARTIDO, siglasDe, tableroInicial } from '../catalogo'
import type {
  DistritoActivo,
  EstadoSimulacion,
  IdPartido,
  PerfilCandidato,
  Postulante,
  TokenFormula,
} from '../types'
import { accesoRP, ambitosDe, ambitosRP, evaluarSimulacion, generoSubrepresentado } from './index'

/**
 * Los contratos del motor, comprobados sobre escenarios completos.
 *
 * `reglas.test.ts` prueba cada regla contra su artículo; aquí se arman
 * postulaciones enteras —una coalición parcial con su siglado, una flexible con
 * sus tableros individuales, un partido local— y se comprueba que las
 * decisiones registradas en `docs/decisiones.md` siguen rigiendo juntas.
 *
 * Existe porque los defectos que más han durado en este proyecto no fueron
 * reglas mal escritas, sino reglas correctas aplicadas sobre el universo
 * equivocado: el encabezado de la Lista "A" medido sobre lo siglado en vez de
 * sobre lo postulado pasó todas las pruebas unitarias, porque ninguna montaba
 * una coalición parcial con el siglado repartido.
 */

let contador = 0

function perfil(genero: 'Mujer' | 'Hombre', joven = false): PerfilCandidato {
  return { genero, esJoven: joven, accionAfirmativa: 'Ninguna' }
}

function formula(genero: 'Mujer' | 'Hombre', joven = false): TokenFormula {
  contador += 1
  return { id: `e${contador}`, propietario: perfil(genero, joven), suplente: perfil(genero, joven) }
}

/** A dónde va cada posición de rentabilidad: siglada, fuera del convenio, o sin postular. */
type Destino = IdPartido | 'fuera' | 'no'

/**
 * Arma una postulación por posición de rentabilidad.
 *
 * Se describe por posición y no por distrito a propósito: lo que deciden las
 * reglas es el orden de rentabilidad, y escribir el escenario en sus términos
 * evita tener que saber qué distrito cae en qué puesto para cada alianza.
 */
function armar(
  postulante: Postulante,
  destino: (posicion: number) => Destino,
  genero: (posicion: number) => 'Mujer' | 'Hombre' | null,
  jovenes: number[] = [],
): EstadoSimulacion {
  const distritos: DistritoActivo[] = tableroInicial(postulante).map((d) => {
    const posicion = d.posicion_rentabilidad
    const donde = destino(posicion)
    const quien = genero(posicion)
    const joven = jovenes.includes(posicion)
    if (donde === 'no') return { ...d, postulacion: { modo: 'sin-postular' } }
    if (donde === 'fuera') {
      const formulas: Record<number, TokenFormula> = {}
      if (quien) for (const partido of postulante.integrantes) formulas[partido] = formula(quien, joven)
      return { ...d, postulacion: { modo: 'fuera', formulas } }
    }
    return {
      ...d,
      postulacion: {
        modo: 'convenio',
        partido: donde,
        formula: quien ? formula(quien, joven) : null,
      },
    }
  })
  return {
    postulante,
    distritos,
    listasRP: postulante.integrantes.map((partido) => ({
      partido,
      posiciones: [null, null, null, null, null],
    })),
  }
}

const PAN_PRI = coalicion(PARTIDO.PAN, PARTIDO.PRI)
const COMUN: Postulante = { integrantes: PAN_PRI.integrantes, modalidad: 'Candidatura Común' }

/** Once distritos siglados 5 al PAN y 6 al PRI, con seis mujeres repartidas. */
const MUJERES_DE_ONCE = [1, 2, 3, 6, 7, 8]
const once = {
  destino: (p: number): Destino => (p > 11 ? 'no' : p <= 5 ? PARTIDO.PAN : PARTIDO.PRI),
  genero: (p: number) => (p > 11 ? null : MUJERES_DE_ONCE.includes(p) ? ('Mujer' as const) : ('Hombre' as const)),
}

function consolidado(estado: EstadoSimulacion, partido: IdPartido) {
  return ambitosDe(estado).find((a) => a.tipo === 'consolidado' && a.partido === partido)
}

describe('escenarios parciales · qué universo mide cada regla', () => {
  it('coalición parcial: la paridad de cada integrante cuenta solo lo que sigla', () => {
    // Artículo 20.2.II: «las candidaturas de la Coalición que le correspondan».
    const estado = armar(PAN_PRI, once.destino, once.genero)
    expect(consolidado(estado, PARTIDO.PAN)?.distritos).toHaveLength(5)
    expect(consolidado(estado, PARTIDO.PRI)?.distritos).toHaveLength(6)
    expect(consolidado(estado, PARTIDO.PAN)?.paridadPropia).toBe(true)
  })

  it('candidatura común: la de cada integrante cuenta el convenio entero', () => {
    // Artículo 20.3.II: «estos espacios», que remiten al total postulado de
    // forma conjunta. El mismo reparto, otra figura, otro universo.
    const estado = armar(COMUN, once.destino, once.genero)
    for (const partido of COMUN.integrantes) {
      expect(consolidado(estado, partido)?.distritos, siglasDe(partido)).toHaveLength(11)
      expect(consolidado(estado, partido)?.paridadPropia, siglasDe(partido)).toBe(true)
    }
  })

  it('coalición total: no se proyecta registro por partido', () => {
    // Artículo 20.2.I: la paridad se verifica «exclusivamente» sobre el
    // conjunto. No hay ámbito consolidado que medir, ni una nota que lo exima:
    // el dictamen emite una sola paridad, la del convenio.
    const estado = armar(
      PAN_PRI,
      (p) => (p <= 7 ? PARTIDO.PAN : PARTIDO.PRI),
      (p) => (p <= 8 ? 'Mujer' : 'Hombre'),
    )
    expect(ambitosDe(estado).filter((a) => a.tipo === 'consolidado')).toEqual([])
    const paridades = evaluarSimulacion(estado).filter((r) => r.regla === 'Paridad general de MR')
    expect(paridades).toHaveLength(1)
    expect(paridades[0].alcance).toContain('Coalición')
  })

  it('el encabezado de la Lista "A" cuenta lo postulado, no lo siglado', () => {
    // Artículos 53.6 y 53.7, que hablan de «las postulaciones» sin acotarlas.
    // Seis mujeres de once: el convenio está en mayoría femenina y los dos
    // socios deben encabezar con hombre, siglen cinco o seis.
    for (const postulante of [PAN_PRI, COMUN]) {
      const estado = armar(postulante, once.destino, once.genero)
      for (const ambito of ambitosRP(estado)) {
        const quien = `${postulante.modalidad} · ${siglasDe(ambito.partido)}`
        expect(ambito.distritosMR, quien).toHaveLength(11)
        expect(generoSubrepresentado(ambito.distritosMR), quien).toBe('Hombre')
      }
    }
  })

  it('el derecho a la asignación cuenta lo postulado, no lo siglado', () => {
    // Artículo 75.1.I. Es el mismo universo que el encabezado, y por el mismo
    // motivo: firmar el convenio es postular en todos sus distritos. Medido
    // sobre lo siglado, ninguno de los dos llegaría a once.
    const estado = armar(PAN_PRI, once.destino, once.genero)
    const ambitos = ambitosDe(estado)
    for (const partido of PAN_PRI.integrantes) {
      const acceso = accesoRP(ambitos, partido)
      expect(acceso.abarcados, siglasDe(partido)).toBe(11)
      expect(acceso.estado, siglasDe(partido)).toBe('acreditado')
    }
  })
})

describe('escenarios parciales · geometría del tablero', () => {
  it('cada tablero se evalúa con su propio ranking, sin acumularse', () => {
    // Artículo 28.8. Una coalición flexible con cuatro distritos en convenio
    // deja a cada integrante un tablero propio de once, renumerado de uno a
    // once y con sus propios bloques.
    const estado = armar(
      PAN_PRI,
      (p) => (p <= 4 ? PARTIDO.PAN : 'fuera'),
      (p) => (p <= 8 ? 'Mujer' : 'Hombre'),
    )
    const tableros = ambitosDe(estado).filter((a) => a.tipo === 'tablero')
    expect(tableros.map((a) => a.distritos.length)).toEqual([4, 11, 11])
    for (const propio of tableros.filter((a) => a.fuera)) {
      // Su paridad no se mide aquí sino en el consolidado del partido, que es
      // donde se suma con lo que sigló.
      expect(propio.paridadPropia, propio.etiqueta).toBe(false)
      expect(propio.distritos.map((d) => d.posicion_rentabilidad)).toEqual(
        Array.from({ length: 11 }, (_, i) => i + 1),
      )
    }
  })

  it('en un tablero de once la prohibición cierra una sola posición', () => {
    // Acuerdo del Consejo General: once es el mínimo del artículo 75.1.I, y con
    // las dos últimas cerradas ese tamaño no tenía composición válida.
    const estado = armar(
      PAN_PRI,
      (p) => (p <= 4 ? PARTIDO.PAN : 'fuera'),
      (p) => (p <= 8 ? 'Mujer' : 'Hombre'),
    )
    for (const propio of ambitosDe(estado).filter((a) => a.tipo === 'tablero' && a.fuera)) {
      expect(
        propio.distritos.filter((d) => d.esBlindada).map((d) => d.posicion_rentabilidad),
        propio.etiqueta,
      ).toEqual([11])
    }
  })

  it('un partido local no lleva bloques, pero sí paridad y medidas', () => {
    // Artículos 23.2 y 29: los bloques no le aplican; la paridad horizontal y
    // las medidas en favor de grupos vulnerables, sí.
    const estado = armar(
      individual(PARTIDO.PESD),
      () => PARTIDO.PESD,
      (p) => (p <= 8 ? 'Mujer' : 'Hombre'),
      [1],
    )
    const tablero = ambitosDe(estado).find((a) => a.tipo === 'tablero')!
    expect(tablero.conBloques).toBe(false)
    expect(tablero.distritos.filter((d) => d.esBlindada)).toEqual([])

    const emitidas = evaluarSimulacion(estado).filter((r) => r.ambito === 'MR')
    const nombres = emitidas.map((r) => r.regla)
    expect(nombres).toContain('Paridad general de MR')
    expect(nombres).toContain('Medida compensatoria de personas jóvenes')
    expect(nombres.filter((n) => n.startsWith('Paridad del bloque'))).toEqual([])
    // Y ninguna de las que sí le aplican queda incumplida con este reparto.
    expect(emitidas.filter((r) => !r.cumple).map((r) => r.regla)).toEqual([])
  })
})

describe('escenarios parciales · medida de personas jóvenes', () => {
  const flexible = (jovenes: number[]) =>
    armar(
      PAN_PRI,
      (p) => (p <= 4 ? PARTIDO.PAN : 'fuera'),
      (p) => (p <= 8 ? 'Mujer' : 'Hombre'),
      jovenes,
    )

  it('la fórmula del convenio cumple por todos los integrantes', () => {
    // Artículo 54.2, primera parte.
    const emitidas = evaluarSimulacion(flexible([1])).filter((r) =>
      r.regla.includes('personas jóvenes'),
    )
    expect(emitidas.every((r) => r.cumple)).toBe(true)
    expect(emitidas.some((r) => r.mensaje.includes('todos los integrantes'))).toBe(true)
  })

  it('si no va en el convenio, cada integrante la cumple en lo suyo', () => {
    // Artículo 54.2, segunda parte: la posición 9 está fuera del convenio, y
    // ahí cada integrante postula su propia fórmula.
    const emitidas = evaluarSimulacion(flexible([9])).filter((r) =>
      r.regla.includes('personas jóvenes'),
    )
    expect(emitidas.every((r) => r.cumple)).toBe(true)
  })
})
