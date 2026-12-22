import { describe, expect, it } from 'vitest'
import {
  coalicion,
  individual,
  PARTIDO,
  rangoDeBloque,
  siglasDe,
  tableroInicial,
  TOTAL_DISTRITOS,
} from '../catalogo'
import type {
  DistritoActivo,
  DistritoEvaluado,
  EstadoSimulacion,
  Genero,
  IdPartido,
  ListaRP,
  PerfilCandidato,
  Postulante,
  ResultadoRegla,
  TokenFormula,
} from '../types'
import {
  accesoRP,
  accionAfirmativaAcreditada,
  CRITERIOS_LEY,
  criteriosFueraDeLey,
  accionAfirmativaRP,
  acreditaInclusionRP,
  admiteEnDistrito,
  admiteEnListaRP,
  alternanciaRP,
  ambitosDe,
  ambitosRP,
  blindajeBaja,
  cuotaIndigena,
  cuotaJoven,
  encabezadoCompensatorioRP,
  esCerrable,
  declinaPostular,
  formulasEnDistrito,
  esFormulaJoven,
  evaluarMR,
  evaluarListaRP,
  evaluarSimulacion,
  evaluarTokens,
  generoSubrepresentado,
  homogeneidadGenero,
  porCompletar,
  integracionDelConvenio,
  repartirConvenio,
  liderazgoBloque,
  mayoriaBloqueImpar,
  minimoJovenes,
  minimoMujeres,
  paridadBloques,
  paridadGeneral,
  requierenSustitucion,
  recontar,
  recuentoDe,
  repartoNecesario,
  umbralRegistroRP,
  validarFormula,
  type Ambito,
  type Criterios,
  type Reparto,
} from './index'

// ─── Constructores de escenario ─────────────────────────────────────────────

function perfil(genero: Genero, extras: Partial<PerfilCandidato> = {}): PerfilCandidato {
  return { genero, esJoven: false, accionAfirmativa: 'Ninguna', ...extras }
}

let contador = 0

/** Por omisión la suplencia replica a la persona propietaria: fórmula homogénea. */
function formula(propietario: PerfilCandidato, suplente = propietario): TokenFormula {
  contador += 1
  return { id: `t${contador}`, propietario, suplente }
}

const GENEROS: Record<string, Genero> = { M: 'Mujer', H: 'Hombre', N: 'No Binario' }

function porPatron(caracter: string): TokenFormula | null {
  if (caracter === '.') return null
  const genero = GENEROS[caracter]
  if (!genero) throw new Error(`Carácter de patrón desconocido: "${caracter}"`)
  return formula(perfil(genero))
}

/**
 * Tablero descrito por un patrón de 15 caracteres, uno por posición de
 * rentabilidad: `M` mujer, `H` hombre, `N` no binario, `.` sin asignar. Los
 * `ajustes` sustituyen la fórmula de una posición concreta.
 */
function tablero(
  patron: string,
  ajustes: Record<number, TokenFormula> = {},
  postulante: Postulante = individual(PARTIDO.PAN),
): DistritoActivo[] {
  const caracteres = patron.replace(/\s/g, '')
  if (caracteres.length !== 15) {
    throw new Error(`El patrón describe ${caracteres.length} posiciones, se esperaban 15`)
  }
  return tableroInicial(postulante).map((distrito, i) => ({
    ...distrito,
    postulacion: {
      modo: 'convenio',
      partido: postulante.integrantes[0],
      formula: ajustes[i + 1] ?? porPatron(caracteres[i]),
    },
  }))
}

/** Reparte el convenio por posición de rentabilidad: partido, o fuera de él. */
function repartir(
  distritos: DistritoActivo[],
  destino: (posicion: number) => IdPartido | 'fuera',
): DistritoActivo[] {
  return distritos.map((d) => {
    const elegido = destino(d.posicion_rentabilidad)
    const formula = d.postulacion.modo === 'convenio' ? d.postulacion.formula : null
    return {
      ...d,
      postulacion:
        elegido === 'fuera'
          ? { modo: 'fuera' as const, formulas: formula ? { [PARTIDO.PAN]: formula } : {} }
          : { modo: 'convenio' as const, partido: elegido, formula },
    }
  })
}

/** Los distritos proyectados como los ve la postulación conjunta. */
function evaluados(distritos: DistritoActivo[]): DistritoEvaluado[] {
  return [...ambitoDe(distritos).distritos]
}

function lista(
  partido: IdPartido,
  patron: string,
  ajustes: Record<number, TokenFormula> = {},
): ListaRP {
  const caracteres = patron.replace(/\s/g, '')
  if (caracteres.length !== 5) {
    throw new Error(`La lista describe ${caracteres.length} posiciones, se esperaban 5`)
  }
  return {
    partido,
    posiciones: [...caracteres].map((c, i) => ajustes[i + 1] ?? porPatron(c)),
  }
}

function simulacion(
  distritos: DistritoActivo[],
  listasRP: ListaRP[] = [],
  postulante: Postulante = individual(PARTIDO.PAN),
): EstadoSimulacion {
  return { postulante, distritos, listasRP }
}

/** El tablero de un partido que compite solo, tal como lo arma el motor. */
function ambitoDe(distritos: DistritoActivo[], postulante = individual(PARTIDO.PAN)): Ambito {
  const tablero = ambitosDe(simulacion(distritos, [], postulante)).find(
    (a) => a.tipo === 'tablero',
  )
  if (!tablero) throw new Error('No se produjo ningún tablero')
  return tablero
}

function regla(resultados: ResultadoRegla[], nombre: string): ResultadoRegla {
  const encontrada = resultados.find((r) => r.regla.startsWith(nombre))
  if (!encontrada) throw new Error(`No se emitió la regla "${nombre}"`)
  return encontrada
}

const INDIGENA = perfil('Hombre', { accionAfirmativa: 'Indígena' })
const JOVEN = perfil('Hombre', { esJoven: true })

/** Para PAN el Distrito XV cae en la posición 14. Ver docs/decisiones.md. */
const POSICION_XV_PAN = 14

function distritoEn(posicion: number): DistritoEvaluado {
  const distrito = evaluados(tablero('...............')).find(
    (d) => d.posicion_rentabilidad === posicion,
  )
  if (!distrito) throw new Error(`No hay distrito en la posición ${posicion}`)
  return distrito
}

// ─────────────────────────────────────────────────────────────────────────────
// Fórmulas
// ─────────────────────────────────────────────────────────────────────────────

describe('homogeneidad de género', () => {
  it('acepta la fórmula de mujer con suplencia mujer', () => {
    expect(homogeneidadGenero(formula(perfil('Mujer'))).cumple).toBe(true)
  })

  it('rechaza la fórmula de mujer con suplencia hombre', () => {
    const resultado = homogeneidadGenero(formula(perfil('Mujer'), perfil('Hombre')))
    expect(resultado.cumple).toBe(false)
    expect(resultado.gravedad).toBe('sustitucion')
  })

  it('rechaza la suplencia no binaria de una propietaria mujer, que para paridad cuenta como hombre', () => {
    expect(homogeneidadGenero(formula(perfil('Mujer'), perfil('No Binario'))).cumple).toBe(false)
  })

  it('deja libre la suplencia cuando la persona propietaria es hombre o no binaria', () => {
    expect(homogeneidadGenero(formula(perfil('Hombre'), perfil('Mujer'))).cumple).toBe(true)
    expect(homogeneidadGenero(formula(perfil('No Binario'), perfil('Hombre'))).cumple).toBe(true)
  })
})

describe('validez de la fórmula frente a acreditación de cuota', () => {
  it('admite la fórmula que combina grupos: es candidatura válida por la vía ordinaria', () => {
    const mixta = formula(INDIGENA, perfil('Hombre', { accionAfirmativa: 'Discapacidad' }))
    expect(validarFormula(mixta).every((r) => r.cumple)).toBe(true)
    expect(accionAfirmativaAcreditada(mixta)).toBeNull()
  })

  it('admite la suplencia sin adscripción de una propietaria indígena', () => {
    const conNinguna = formula(INDIGENA, perfil('Hombre'))
    expect(validarFormula(conNinguna).every((r) => r.cumple)).toBe(true)
    expect(accionAfirmativaAcreditada(conNinguna)).toBeNull()
  })

  it('solo el género invalida una fórmula', () => {
    const desigual = validarFormula(formula(perfil('Mujer'), perfil('Hombre')))
    expect(desigual).toHaveLength(1)
    expect(desigual[0].cumple).toBe(false)
    expect(validarFormula(formula(INDIGENA)).map((r) => r.regla)).toEqual([
      'Homogeneidad de género de la fórmula',
    ])
  })

  it('acredita la cuota solo cuando ambos integrantes comparten el grupo', () => {
    expect(accionAfirmativaAcreditada(formula(INDIGENA))).toBe('Indígena')
    expect(accionAfirmativaAcreditada(formula(INDIGENA, perfil('Hombre')))).toBeNull()
  })

  it('admite la fórmula con un solo integrante joven, que no acredita la cuota', () => {
    const media = formula(JOVEN, perfil('Hombre'))
    expect(validarFormula(media).every((r) => r.cumple)).toBe(true)
    expect(esFormulaJoven(media)).toBe(false)
    expect(esFormulaJoven(formula(JOVEN))).toBe(true)
  })

  it('no exige nada a la persona no binaria, que no declaró la cuota', () => {
    const noBinaria = formula(perfil('No Binario'), perfil('Hombre'))
    expect(validarFormula(noBinaria).every((r) => r.cumple)).toBe(true)
    expect(accionAfirmativaAcreditada(noBinaria)).toBeNull()
  })

  it('acredita diversidad sexual a la fórmula de dos personas no binarias sin declararla', () => {
    expect(accionAfirmativaAcreditada(formula(perfil('No Binario')))).toBe('Diversidad Sexual')
  })
})

describe('admisión en un distrito', () => {
  it('deja pasar cualquier fórmula a un distrito ordinario', () => {
    const mixta = formula(INDIGENA, perfil('Hombre', { accionAfirmativa: 'Discapacidad' }))
    expect(admiteEnDistrito(mixta, distritoEn(1))).toBeNull()
    expect(admiteEnDistrito(formula(perfil('Mujer')), distritoEn(1))).toBeNull()
  })

  it('rechaza fórmulas encabezadas por mujeres en la posición blindada', () => {
    const resultado = admiteEnDistrito(formula(perfil('Mujer')), distritoEn(15))
    expect(resultado?.gravedad).toBe('sustitucion')
    expect(resultado?.regla).toBe('Prohibición en distritos de menor porcentaje de votación')
    expect(admiteEnDistrito(formula(perfil('Mujer')), distritoEn(13))).toBeNull()
  })

  it('deja libre el tablero de dos distritos huérfanos, sin bloque Bajo', () => {
    const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)
    // Trece distritos en convenio, dos fuera: el reparto 1-1-0 deja el bloque
    // Bajo vacío, así que ninguna posición queda blindada.
    const distritos = repartir(tablero('...............', {}, alianza), (p) =>
      p <= 13 ? PARTIDO.PRI : 'fuera',
    )
    const huerfanos = ambitosDe(simulacion(distritos, [], alianza)).find(
      (a) => a.etiqueta === 'PAN: postulaciones en lo individual',
    )!
    expect(huerfanos.distritos.map((d) => d.bloque)).toEqual(['Alta', 'Media'])
    expect(huerfanos.distritos.some((d) => d.esBlindada)).toBe(false)
    // Y por tanto admite una fórmula encabezada por mujer en cualquiera de las dos.
    for (const distrito of huerfanos.distritos) {
      expect(admiteEnDistrito(formula(perfil('Mujer')), distrito)).toBeNull()
    }
    expect(blindajeBaja(huerfanos).cumple).toBe(true)
    expect(blindajeBaja(huerfanos).mensaje).toContain('inoperante')
  })

  it('admite perfiles no binarios y hombres en la posición blindada', () => {
    expect(admiteEnDistrito(formula(perfil('No Binario')), distritoEn(15))).toBeNull()
    expect(admiteEnDistrito(formula(perfil('Hombre')), distritoEn(15))).toBeNull()
  })

  it('rechaza también la suplencia mujer: el 28.2 no distingue el cargo', () => {
    // «En ningún caso se podrán postular candidaturas del género femenino»: una
    // suplente es una candidata registrada como tal, y `H-M` encabeza como
    // hombre pero lleva una mujer dentro.
    const hombreConSuplenteMujer = formula(perfil('Hombre'), perfil('Mujer'))
    const noBinarioConSuplenteMujer = formula(perfil('No Binario'), perfil('Mujer'))
    expect(admiteEnDistrito(hombreConSuplenteMujer, distritoEn(15))?.gravedad).toBe('sustitucion')
    expect(admiteEnDistrito(noBinarioConSuplenteMujer, distritoEn(15))?.gravedad).toBe(
      'sustitucion',
    )
    // Y fuera de las posiciones cerradas siguen siendo lícitas.
    expect(admiteEnDistrito(hombreConSuplenteMujer, distritoEn(1))).toBeNull()
  })

  it('con la otra lectura, la suplencia mujer sí pasa', () => {
    const soloPropietaria = { ...CRITERIOS_LEY, alcanceMenorVotacion: 'propietaria' as const }
    const hombreConSuplenteMujer = formula(perfil('Hombre'), perfil('Mujer'))
    expect(admiteEnDistrito(hombreConSuplenteMujer, distritoEn(15), soloPropietaria)).toBeNull()
    // La propietaria mujer sigue rechazada en las dos lecturas.
    expect(
      admiteEnDistrito(formula(perfil('Mujer')), distritoEn(15), soloPropietaria),
    ).not.toBeNull()
  })

  it('no reserva el Distrito XV: admite cualquier fórmula', () => {
    // Artículo 56.1: los partidos «podrán» postular ahí una fórmula
    // integrada por personas indígenas, y el 56.2 la llama optativa. No es un
    // espacio reservado, así que el arrastre no puede rebotar por ese motivo.
    const xv = distritoEn(POSICION_XV_PAN)
    expect(xv.mayoria_indigena).toBe(true)
    const mixta = formula(INDIGENA, perfil('Hombre', { accionAfirmativa: 'Discapacidad' }))
    expect(admiteEnDistrito(mixta, xv)).toBeNull()
    expect(admiteEnDistrito(formula(INDIGENA), xv)).toBeNull()
    expect(admiteEnDistrito(formula(perfil('Hombre')), xv)).toBeNull()
  })

  it('en el Distrito XV solo queda en pie la prohibición del 28.2', () => {
    // Para PAN el Distrito XV cae en la posición 14. Lo único que ahí impide una
    // postulación es el género de quien encabeza, no la adscripción.
    const rechazo = admiteEnDistrito(formula(perfil('Mujer')), distritoEn(POSICION_XV_PAN))
    expect(rechazo?.regla).toBe('Prohibición en distritos de menor porcentaje de votación')
    const mujerIndigena = perfil('Mujer', { accionAfirmativa: 'Indígena' })
    expect(admiteEnDistrito(formula(mujerIndigena), distritoEn(POSICION_XV_PAN))?.regla).toBe(
      'Prohibición en distritos de menor porcentaje de votación',
    )
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Ámbitos
// ─────────────────────────────────────────────────────────────────────────────

describe('ámbitos de evaluación', () => {
  it('separa el tablero del registro para un partido que compite solo', () => {
    const ambitos = ambitosDe(simulacion(tablero('...............')))
    expect(ambitos.map((a) => `${a.etiqueta}|${a.tipo}`)).toEqual([
      'PAN|tablero',
      'PAN: paridad global|consolidado',
    ])
    expect(ambitos[0].distritos).toHaveLength(15)
  })

  it('ordena a los integrantes por registro, sea cual sea el orden de elección', () => {
    // Elegidos PRI, SOMOS y PAN en ese orden; deben salir PAN-PRI-SOMOS.
    // El `id_partido` es el orden de registro, así que ordenar por él reproduce
    // el orden oficial. Se normaliza al construir el postulante, de modo que el
    // emblema, el tinte del encabezado, las pestañas y las Listas "A" quedan
    // alineados sin que ninguno de ellos tenga que reordenar por su cuenta.
    const alianza = coalicion(PARTIDO.PRI, PARTIDO.SOMOS, PARTIDO.PAN)
    expect(alianza.integrantes).toEqual([PARTIDO.PAN, PARTIDO.PRI, PARTIDO.SOMOS])

    // Con un distrito fuera del convenio la coalición es parcial y cada
    // integrante lleva su tablero y su registro.
    const distritos = repartir(tablero('...............', {}, alianza), (p) =>
      p === 15 ? 'fuera' : PARTIDO.PRI,
    )
    const ambitos = ambitosDe(simulacion(distritos, [], alianza))
    expect(ambitos[0].etiqueta).toBe('Coalición PAN-PRI-SOMOS')
    expect(ambitos.filter((a) => a.tipo === 'consolidado').map((a) => a.etiqueta)).toEqual([
      'PAN: paridad global',
      'PRI: paridad global',
      'SOMOS: paridad global',
    ])
  })

  it('en coalición total produce solo el tablero del convenio', () => {
    // Artículo 20.2.I: la paridad se verifica «exclusivamente» sobre el conjunto.
    // No hay registro por partido que medir, y el siglado de cada uno es un
    // acuerdo interno de la coalición.
    const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)
    const distritos = repartir(tablero('...............', {}, alianza), (p) =>
      p % 2 === 1 ? PARTIDO.PRI : PARTIDO.PAN,
    )
    const ambitos = ambitosDe(simulacion(distritos, [], alianza))
    expect(ambitos.map((a) => a.etiqueta)).toEqual(['Coalición PAN-PRI'])
    expect(ambitos[0].distritos).toHaveLength(15)
    expect(ambitos[0].coalicionTotal).toBe(true)
  })

  it('no trata como total una coalición con distritos sin decidir', () => {
    // Diez siglados y cinco pendientes es una coalición parcial a medio armar,
    // como dice la Fase 1. Que ninguno esté fuera del convenio no la hace total.
    const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)
    const distritos = repartir(tablero('...............', {}, alianza), (p) =>
      p % 2 === 1 ? PARTIDO.PRI : PARTIDO.PAN,
    ).map((d) =>
      d.posicion_rentabilidad > 10 ? { ...d, postulacion: { modo: 'sin-decidir' as const } } : d,
    )
    const estado = simulacion(distritos, [], alianza)
    expect(repartirConvenio(estado).clase).toBe('Parcial')
    const ambitos = ambitosDe(estado)
    expect(ambitos[0].coalicionTotal).toBeUndefined()
    expect(ambitos.map((a) => a.etiqueta)).toContain('PAN: paridad global')
  })

  it('en coalición parcial añade un tablero propio a cada integrante', () => {
    const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)
    // Once distritos en convenio, cuatro fuera: coalición parcial.
    const distritos = repartir(tablero('...............', {}, alianza), (p) =>
      p > 11 ? 'fuera' : p % 2 === 1 ? PARTIDO.PRI : PARTIDO.PAN,
    )
    const ambitos = ambitosDe(simulacion(distritos, [], alianza))
    expect(ambitos.map((a) => a.etiqueta)).toEqual([
      'Coalición PAN-PRI',
      'PAN: postulaciones en lo individual',
      'PAN: paridad global',
      'PRI: postulaciones en lo individual',
      'PRI: paridad global',
    ])
    // Los cuatro distritos fuera del convenio aparecen una vez por integrante.
    expect(ambitos[1].distritos).toHaveLength(4)
    expect(ambitos[3].distritos).toHaveLength(4)
    // Y el registro de cada uno suma el convenio entero más esos cuatro: el
    // siglado no reparte las candidaturas para la paridad.
    expect(ambitos[2].distritos).toHaveLength(11 + 4)
    expect(ambitos[4].distritos).toHaveLength(11 + 4)
  })

  it('aísla los distritos huérfanos y les reintegra bloques propios', () => {
    const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)
    // Ocho distritos en convenio, siete fuera: el caso del artículo 27.
    const distritos = repartir(tablero('...............', {}, alianza), (p) =>
      p <= 8 ? PARTIDO.PRI : 'fuera',
    )
    const ambitos = ambitosDe(simulacion(distritos, [], alianza))
    const huerfanos = ambitos.find((a) => a.etiqueta === 'PRI: postulaciones en lo individual')!

    expect(huerfanos.distritos).toHaveLength(7)
    // Renumerados del 1 al 7, no en las posiciones 9 a 15 del ranking de quince.
    expect(huerfanos.distritos.map((d) => d.posicion_rentabilidad)).toEqual([1, 2, 3, 4, 5, 6, 7])
    const cuenta = (bloque: string) => huerfanos.distritos.filter((d) => d.bloque === bloque).length
    expect([cuenta('Alta'), cuenta('Media'), cuenta('Baja')]).toEqual([3, 2, 2])
    // Y el blindaje se corre a las dos últimas de este tablero.
    expect(
      huerfanos.distritos.filter((d) => d.esBlindada).map((d) => d.posicion_rentabilidad),
    ).toEqual([6, 7])
  })

  it('reintegra también el tablero del convenio cuando la coalición es parcial', () => {
    const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)
    const distritos = repartir(tablero('...............', {}, alianza), (p) =>
      p <= 8 ? PARTIDO.PRI : 'fuera',
    )
    const convenio = ambitosDe(simulacion(distritos, [], alianza))[0]
    expect(convenio.distritos.map((d) => d.posicion_rentabilidad)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    const cuenta = (bloque: string) => convenio.distritos.filter((d) => d.bloque === bloque).length
    expect([cuenta('Alta'), cuenta('Media'), cuenta('Baja')]).toEqual([3, 3, 2])
  })

  it('da a cada partido su propia competitividad fuera del convenio', () => {
    const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)
    const distritos = repartir(tablero('...............', {}, alianza), () => 'fuera')
    const ambitos = ambitosDe(simulacion(distritos, [], alianza))
    const pri = ambitos.find((a) => a.etiqueta === 'PRI: postulaciones en lo individual')!
    const pan = ambitos.find((a) => a.etiqueta === 'PAN: postulaciones en lo individual')!
    const posicionDe = (ambito: Ambito, id: number) =>
      ambito.distritos.find((d) => d.id_distrito === id)!.posicion_rentabilidad
    // El Distrito XV es el más rentable para el PRI y de los peores para el PAN.
    expect(posicionDe(pri, 15)).toBe(1)
    expect(posicionDe(pan, 15)).toBe(14)
  })

  it('reparte las reglas: los bloques al tablero y los conteos al registro', () => {
    const ambitos = ambitosDe(simulacion(tablero('...............')))
    const tableroPAN = ambitos.find((a) => a.tipo === 'tablero')!
    const registroPAN = ambitos.find((a) => a.tipo === 'consolidado')!
    expect(evaluarMR(tableroPAN).map((r) => r.regla)).toEqual([
      'Paridad del bloque Alta',
      'Paridad del bloque Media',
      'Paridad del bloque Baja',
      'Bloque encabezado por fórmula integrada por mujeres',
      'Prohibición en distritos de menor porcentaje de votación',
      'Medida compensatoria de personas jóvenes',
      'Medida compensatoria de personas indígenas',
    ])
    // La cuota joven no está aquí: su sujeto obligado es la coalición, no el
    // partido, así que vive en el tablero.
    expect(evaluarMR(registroPAN).map((r) => r.regla)).toEqual(['Paridad general de MR'])
  })

  it('retira el liderazgo de bloque en un tablero parcial, no la mayoría impar', () => {
    const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)
    const distritos = repartir(tablero('...............', {}, alianza), (p) =>
      p <= 13 ? PARTIDO.PRI : 'fuera',
    )
    const ambitos = ambitosDe(simulacion(distritos, [], alianza))
    const convenio = ambitos[0]
    const huerfanos = ambitos.find((a) => a.etiqueta === 'PAN: postulaciones en lo individual')!

    // El artículo 28.1 solo corre con los quince distritos del Estado; el 28.4 y
    // el 28.5 no están condicionados y corren en todos los tableros.
    expect(convenio.distritos).toHaveLength(13)
    for (const parcial of [convenio, huerfanos]) {
      const reglas = evaluarMR(parcial).map((r) => r.regla)
      expect(reglas).toContain('Mayoría de fórmulas encabezadas por mujeres en bloques impares')
      expect(reglas).not.toContain('Bloque encabezado por fórmula integrada por mujeres')
    }
  })

  it('arrastra el siglado al proyectar, y lo deja nulo fuera del convenio', () => {
    const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)
    const distritos = repartir(tablero('...............', {}, alianza), (p) =>
      p > 12 ? 'fuera' : p % 2 === 1 ? PARTIDO.PRI : PARTIDO.PAN,
    )
    const ambitos = ambitosDe(simulacion(distritos, [], alianza))
    const convenio = ambitos[0]
    expect(
      convenio.distritos.map((d) => [d.posicion_rentabilidad, d.siglado]),
    ).toEqual([
      [1, PARTIDO.PRI],
      [2, PARTIDO.PAN],
      [3, PARTIDO.PRI],
      [4, PARTIDO.PAN],
      [5, PARTIDO.PRI],
      [6, PARTIDO.PAN],
      [7, PARTIDO.PRI],
      [8, PARTIDO.PAN],
      [9, PARTIDO.PRI],
      [10, PARTIDO.PAN],
      [11, PARTIDO.PRI],
      [12, PARTIDO.PAN],
    ])

    // Fuera del convenio no hay nada que siglar: cada integrante postula por su
    // cuenta, y el tablero individual lo dice por sí mismo.
    const propio = ambitos.find((a) => a.etiqueta === 'PRI: postulaciones en lo individual')!
    expect(propio.distritos.every((d) => d.siglado === null)).toBe(true)
  })
})

describe('integración del convenio', () => {
  const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)

  it('no aplica a quien compite solo', () => {
    expect(integracionDelConvenio(simulacion(tablero('...............')))).toBeNull()
  })

  it('es pendiente mientras queden distritos sin decidir', () => {
    // `tableroInicial` de una alianza nace sin decidir: repartirlo es la Fase 1.
    const estado = simulacion(tableroInicial(alianza), [], alianza)
    expect(integracionDelConvenio(estado)?.gravedad).toBe('por-completar')
    expect(integracionDelConvenio(estado)?.mensaje).toContain('Faltan 15')
  })

  it('clasifica el convenio según cuántos distritos abarca', () => {
    const clase = (limite: number) => {
      const distritos = repartir(tablero('...............', {}, alianza), (p) =>
        p <= limite ? PARTIDO.PRI : 'fuera',
      )
      return integracionDelConvenio(simulacion(distritos, [], alianza))
    }
    expect(clase(15)?.mensaje).toContain('Total')
    expect(clase(8)?.mensaje).toContain('Parcial')
    expect(clase(4)?.mensaje).toContain('Flexible')
    expect(clase(3)?.gravedad).toBe('sustitucion')
  })

  it('la candidatura común es total con los quince y parcial con menos', () => {
    // No tiene clase flexible ni mínimo de distritos: esa escala es la de las
    // coaliciones, del artículo 9.
    const comun: Postulante = { integrantes: [PARTIDO.PAN, PARTIDO.PRI], modalidad: 'Candidatura Común' }
    const clase = (limite: number) => {
      const distritos = repartir(tablero('...............', {}, comun), (p) =>
        p <= limite ? PARTIDO.PRI : 'fuera',
      )
      return integracionDelConvenio(simulacion(distritos, [], comun))
    }
    expect(clase(15)?.mensaje).toContain('Candidatura Común Total')
    for (const limite of [14, 8, 4, 3, 1]) {
      const resultado = clase(limite)
      expect(resultado?.mensaje, `${limite} distritos`).toContain('Candidatura Común Parcial')
      expect(resultado?.cumple, `${limite} distritos`).toBe(true)
    }
  })

  it('el mensaje de la candidatura común no habla de coalición', () => {
    const comun: Postulante = { integrantes: [PARTIDO.PAN, PARTIDO.PRI], modalidad: 'Candidatura Común' }
    const distritos = repartir(tablero('...............', {}, comun), (p) =>
      p <= 3 ? PARTIDO.PRI : 'fuera',
    )
    expect(integracionDelConvenio(simulacion(distritos, [], comun))?.mensaje).not.toMatch(
      /coalición|Flexible/i,
    )
  })
})

describe('distritos del convenio sin postulación', () => {
  // El convenio los abarca, pero la alianza decide no postular ahí. Cuentan para
  // la clase del convenio y para nada más.
  const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)
  const comun: Postulante = { integrantes: [PARTIDO.PAN, PARTIDO.PRI], modalidad: 'Candidatura Común' }

  function retirar(distritos: DistritoActivo[], posiciones: number[]): DistritoActivo[] {
    return distritos.map((d) =>
      posiciones.includes(d.posicion_rentabilidad) && d.postulacion.modo === 'convenio'
        ? {
            ...d,
            postulacion: { modo: 'convenio-sin-postular' as const, partido: d.postulacion.partido },
          }
        : d,
    )
  }

  function todoEnConvenio(postulante: Postulante, patron = '...............') {
    return repartir(tablero(patron, {}, postulante), (p) =>
      p <= 8 ? PARTIDO.PRI : PARTIDO.PAN,
    )
  }

  it('una coalición acordada como total lo sigue siendo, sin registro por partido', () => {
    const estado = simulacion(retirar(todoEnConvenio(alianza), [14, 15]), [], alianza)
    const integracion = integracionDelConvenio(estado)
    expect(integracion?.cumple).toBe(true)
    expect(integracion?.mensaje).toContain('Coalición Total')
    expect(integracion?.mensaje).toContain('En 2 distritos del convenio no se postula')
    // El artículo 20.2 sigue midiendo la paridad solo sobre el conjunto.
    const ambitos = ambitosDe(estado)
    expect(ambitos.some((a) => a.tipo === 'consolidado')).toBe(false)
    expect(ambitos[0].coalicionTotal).toBe(true)
  })

  it('una candidatura común acordada como total lo sigue siendo', () => {
    const estado = simulacion(retirar(todoEnConvenio(comun), [14, 15]), [], comun)
    expect(integracionDelConvenio(estado)?.mensaje).toContain('Candidatura Común Total')
  })

  it('no se cuenta como distrito sin decidir', () => {
    // `repartirConvenio` cuenta como pendiente lo que no reconoce: sin atenderlo,
    // la integración pediría decidir un distrito que ya está decidido.
    const estado = simulacion(retirar(todoEnConvenio(alianza), [15]), [], alianza)
    expect(integracionDelConvenio(estado)?.mensaje).not.toContain('Faltan')
  })

  it('sale del tablero y los bloques se rehacen sin él', () => {
    const estado = simulacion(retirar(todoEnConvenio(alianza), [14, 15]), [], alianza)
    const convenio = ambitosDe(estado).find((a) => a.tipo === 'tablero' && !a.fuera)!
    expect(convenio.distritos).toHaveLength(13)
    expect(Math.max(...convenio.distritos.map((d) => d.posicion_rentabilidad))).toBe(13)
  })

  it('la paridad del convenio se mide sobre lo que se postula', () => {
    const estado = simulacion(
      retirar(todoEnConvenio(alianza, 'MMMHH MMHHH MMHHH'), [14, 15]),
      [],
      alianza,
    )
    const general = ambitosDe(estado)
      .flatMap((a) => evaluarMR(a))
      .find((r) => r.regla.startsWith('Paridad general'))!
    expect(general.mensaje).toContain('de 13')
  })

  it('no cuenta para el umbral de once distritos de la representación proporcional', () => {
    // Ahí no se registra ninguna candidatura. Quince en el convenio con cinco sin
    // postular son diez registros: no alcanzan.
    // Sin derecho a Lista «A» la regla se cumple —once no es un mínimo de
    // registro—, así que se comprueba el acceso, no el cumplimiento.
    const estado = simulacion(retirar(todoEnConvenio(alianza), [11, 12, 13, 14, 15]), [], alianza)
    const sinDerecho = umbralRegistroRP(ambitosDe(estado), PARTIDO.PAN)
    expect(sinDerecho.mensaje).toContain('postula en 10 distritos')
    expect(sinDerecho.mensaje).toContain('No tiene derecho a Lista "A"')
    // Y con los quince postulados, sí lo tiene.
    const completo = simulacion(todoEnConvenio(alianza), [], alianza)
    expect(umbralRegistroRP(ambitosDe(completo), PARTIDO.PAN).mensaje).not.toContain(
      'no tiene derecho',
    )
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Mayoría relativa
// ─────────────────────────────────────────────────────────────────────────────

describe('paridad general', () => {
  it('cumple con ocho de quince fórmulas encabezadas por mujeres', () => {
    expect(paridadGeneral(ambitoDe(tablero('MMMHH MMMHH MMHHH'))).cumple).toBe(true)
  })

  it('es pendiente mientras el faltante siga cabiendo en los distritos vacíos', () => {
    const resultado = paridadGeneral(ambitoDe(tablero('MMMHH MMMHH .....')))
    expect(resultado.cumple).toBe(false)
    expect(resultado.gravedad).toBe('por-completar')
  })

  it('con quince admite siete de cada género y no pone techo', () => {
    // Criterio del Consejo General del 14 de diciembre de 2026: siete mujeres y
    // ocho hombres, o al revés.
    const siete = paridadGeneral(ambitoDe(tablero('MMMHH MMMHH MHHHH')))
    expect(siete.cumple).toBe(true)
    expect(siete.mensaje).toContain('mínimo 7')
    const ocho = paridadGeneral(ambitoDe(tablero('MMMHH MMMHH MMHHH')))
    expect(ocho.cumple).toBe(true)
    const nueve = paridadGeneral(ambitoDe(tablero('MMMMM MMMMH HHHHH')))
    expect(nueve.cumple).toBe(true)
    const seis = paridadGeneral(ambitoDe(tablero('MMMHH MMMHH HHHHH')))
    expect(seis.cumple).toBe(false)
    expect(seis.mensaje).toContain('El mínimo de 7')
  })

  it('fuera de quince sigue exigiendo la mitad redondeada hacia arriba (artículo 23.1)', () => {
    const r = paridadGeneral(ambitoDe(tablero('MMMHHHH ........')), {
      ...CRITERIOS_LEY,
      denominadorParidad: 'registradas',
    })
    // Tres de siete registradas: el mínimo es cuatro.
    expect(r.cumple).toBe(false)
  })

  describe('con el criterio del 7 u 8', () => {
    const acotado = { ...CRITERIOS_LEY, margenParidad: 'acotado' } as const

    it('admite la fórmula sobrante para cualquier género: siete mujeres y ocho hombres', () => {
      const resultado = paridadGeneral(ambitoDe(tablero('MMMHH MMMHH MHHHH')), acotado)
      expect(resultado.cumple).toBe(true)
      expect(resultado.mensaje).toContain('7 de 15')
      expect(resultado.mensaje).toContain('entre 7 y 8')
    })

    it('pone techo a las mujeres: nueve de quince exceden', () => {
      const resultado = paridadGeneral(ambitoDe(tablero('MMMMM MMMMH HHHHH')), acotado)
      expect(resultado.cumple).toBe(false)
      expect(resultado.gravedad).toBe('sustitucion')
      expect(resultado.mensaje).toContain('El máximo de 8')
      expect(resultado.mensaje).toContain('hay 9 fórmulas de mujeres y 6 de hombres')
    })

    it('el techo de mujeres no se repara llenando huecos', () => {
      // Nueve mujeres con distritos vacíos: el máximo es de ocho sobre los
      // quince, y ningún hombre que se agregue lo baja.
      const resultado = paridadGeneral(ambitoDe(tablero('MMMMM MMMM. .....')), acotado)
      expect(resultado.gravedad).toBe('sustitucion')
    })
  })

  it('sigue siendo subsanable con el tablero lleno: la vía es sustituir', () => {
    // Seis mujeres y nueve hombres en los quince distritos. El mínimo de ocho no
    // está cumplido, pero la ley no lo tiene por irreparable: obliga al Instituto
    // a fijar plazo para sustituir antes de cancelar nada.
    const resultado = paridadGeneral(ambitoDe(tablero('MMMHH MMHHH MHHHH')))
    expect(resultado.cumple).toBe(false)
    expect(resultado.gravedad).toBe('sustitucion')
    expect(resultado.mensaje).toContain('hay 6 fórmulas de mujeres y 9 de hombres')
    expect(resultado.mensaje).toContain('sustituir')
  })

  it('avisa de que llenar los huecos no bastará, antes de que se acaben', () => {
    // Diez distritos ocupados por hombres y cinco vacíos: aunque los cinco se
    // llenen con mujeres, cinco no llega a ocho.
    const resultado = paridadGeneral(ambitoDe(tablero('HHHHH HHHHH .....')))
    expect(resultado.gravedad).toBe('sustitucion')
    expect(resultado.mensaje).toContain('no bastan')
  })

  it('la gravedad nombra la vía de reparación, no la gravedad del hecho', () => {
    // Con hueco suficiente basta asignar; sin él, hay que reemplazar. Ninguno de
    // los dos casos es irreparable, y el tipo ya no tiene cómo decir que lo sea.
    const conHueco = ['MMMHH MMMHH ..HHH', 'MMMHH MM... .....']
    const sinRemedioPorAsignar = [
      'HHHHH HHHHH HHHHH',
      'MMMHH MMHHH MHHHH',
      'HHHHH HHHHH .....',
    ]
    for (const patron of conHueco) {
      expect(paridadGeneral(ambitoDe(tablero(patron))).gravedad).toBe('por-completar')
    }
    for (const patron of sinRemedioPorAsignar) {
      expect(paridadGeneral(ambitoDe(tablero(patron))).gravedad).toBe('sustitucion')
    }
  })

  it('concuerda el singular cuando hay una sola fórmula de mujeres', () => {
    const resultado = paridadGeneral(ambitoDe(tablero('MHHHH HHHHH HHHHH')))
    expect(resultado.mensaje).toContain('hay 1 fórmula de mujeres y 14 de hombres')
  })

  it('mide el mínimo sobre el registro del partido, no sobre los quince', () => {
    // Coalición parcial: once distritos en convenio, dos en los que nadie
    // postula y dos fuera. El registro del PAN son trece, no quince, y el
    // mínimo sale de ese universo.
    const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)
    const distritos = retirar(
      repartir(tablero('MMMMM HHHHH HHHHH', {}, alianza), (p) =>
        p <= 4 ? PARTIDO.PAN : p > 13 ? 'fuera' : PARTIDO.PRI,
      ),
      [12, 13],
    )
    const pan = ambitosDe(simulacion(distritos, [], alianza)).find(
      (a) => a.tipo === 'consolidado' && a.partido === PARTIDO.PAN,
    )!
    expect(pan.distritos).toHaveLength(13)
    // Trece distritos piden siete; sobre los quince pediría ocho.
    expect(paridadGeneral(pan).mensaje).toContain('mínimo de 7')
  })

  it('con un universo impar exige la mitad redondeada hacia arriba', () => {
    const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)
    // Trece distritos en convenio: 6.5 se redondea a 7.
    const distritos = repartir(tablero('...............', {}, alianza), (p) =>
      p <= 13 ? PARTIDO.PRI : 'fuera',
    )
    const convenio = ambitosDe(simulacion(distritos, [], alianza))[0]
    expect(convenio.distritos).toHaveLength(13)
    expect(paridadGeneral(convenio).mensaje).toContain('mínimo de 7')
  })

  it('en coalición total la paridad se verifica solo sobre el convenio', () => {
    // Artículo 20.2: los integrantes «podrán distribuir los géneros libremente».
    // PRI sigla ocho distritos con una sola mujer; el conjunto llega a 8 porque
    // PAN carga las siete restantes. Ningún partido debe ser reprochado.
    const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)
    const distritos = repartir(tablero('MHHHHHHH MMMMMMM', {}, alianza), (p) =>
      p <= 8 ? PARTIDO.PRI : PARTIDO.PAN,
    )
    const resultados = ambitosDe(simulacion(distritos, [], alianza)).flatMap((a) => evaluarMR(a))
    const generales = resultados.filter((r) => r.regla.startsWith('Paridad general'))
    expect(generales).toHaveLength(1)
    expect(generales[0].alcance).toBe('Coalición PAN-PRI')
    expect(generales[0].cumple).toBe(true)
    // Se dice una vez, en el convenio, que esa paridad es la de todos.
    expect(generales[0].mensaje).toContain('cuenta para todos los integrantes')
    // Ningún desglose por partido: ni regla ni sección.
    expect(resultados.every((r) => r.alcance === 'Coalición PAN-PRI')).toBe(true)
  })

  it('en coalición parcial cada integrante vuelve a responder por su paridad', () => {
    const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)
    const distritos = repartir(tablero('MHHHHHHH MMMMMMM', {}, alianza), (p) =>
      p > 12 ? 'fuera' : p <= 6 ? PARTIDO.PRI : PARTIDO.PAN,
    )
    const resultados = ambitosDe(simulacion(distritos, [], alianza)).flatMap((a) => evaluarMR(a))
    const alcances = resultados
      .filter((r) => r.regla.startsWith('Paridad general'))
      .map((r) => r.alcance)
    expect(alcances).toEqual([
      'Coalición PAN-PRI',
      'PAN: paridad global',
      'PRI: paridad global',
    ])
    const convenio = resultados.find((r) => r.alcance === 'Coalición PAN-PRI')!
    expect(convenio.mensaje).not.toContain('cuenta para todos los integrantes')
  })

  it('la candidatura común no exime a sus integrantes aunque abarque todo', () => {
    // Artículo 20.3: exige la del convenio y la de cada partido, sin importar el
    // alcance. La exención del 20.2 es exclusiva de la coalición total.
    const comun = { integrantes: [PARTIDO.PRI, PARTIDO.PAN], modalidad: 'Candidatura Común' as const }
    const distritos = repartir(tablero('MHHHHHHH MMMMMMM', {}, comun), (p) =>
      p <= 8 ? PARTIDO.PRI : PARTIDO.PAN,
    )
    const resultados = ambitosDe(simulacion(distritos, [], comun)).flatMap((a) => evaluarMR(a))
    expect(resultados.filter((r) => r.regla.startsWith('Paridad general'))).toHaveLength(3)
  })

  describe('candidatura común: el convenio no se reparte entre los partidos (artículo 20.3)', () => {
    // El 20.3 manda a cada integrante sumar «estos espacios» —las candidaturas
    // postuladas de forma conjunta— a sus postulaciones individuales. El 20.2
    // manda al de una coalición sumar solo las que «le correspondan». Durante un
    // tiempo el motor aplicó la regla de la coalición a las dos figuras, y a cada
    // partido de una candidatura común le contaba solo lo que siglaba.
    // En orden de registro, como lo deja `ordenarPorRegistro` al configurar: la
    // etiqueta de cada ámbito sale de ese orden.
    const comun: Postulante = { integrantes: [PARTIDO.PAN, PARTIDO.PRI], modalidad: 'Candidatura Común' }
    const listas: ListaRP[] = comun.integrantes.map((partido) => ({
      partido,
      posiciones: [null, null, null, null, null],
    }))

    function evaluar(distritos: DistritoActivo[], postulante: Postulante = comun) {
      const estado = simulacion(distritos, listas, postulante)
      const ambitos = ambitosDe(estado)
      const paridad = (alcance: string) =>
        ambitos
          .flatMap((a) => evaluarMR(a))
          .find((r) => r.regla.startsWith('Paridad general') && r.alcance === alcance)!
      const registro = (partido: IdPartido) =>
        ambitos.find((a) => a.tipo === 'consolidado' && a.partido === partido)!
      return { estado, paridad, registro }
    }

    /** PRI declina los distritos que quedan fuera del convenio; PAN los postula. */
    function priDeclina(distritos: DistritoActivo[]): DistritoActivo[] {
      return distritos.map((d) =>
        d.postulacion.modo === 'fuera'
          ? {
              ...d,
              postulacion: {
                modo: 'fuera' as const,
                formulas: { ...d.postulacion.formulas, [PARTIDO.PRI]: 'sin-postular' as const },
              },
            }
          : d,
      )
    }

    it('cada integrante carga el convenio entero, no solo lo que sigla', () => {
      // PRI sigla ocho con una sola mujer; PAN siete, todas mujeres. El convenio
      // tiene ocho de quince. Con la regla de la coalición, PRI fallaba con uno de
      // ocho aunque el convenio cumpliera y no postulara nada por su cuenta.
      const distritos = repartir(tablero('MHHHHHHH MMMMMMM', {}, comun), (p) =>
        p <= 8 ? PARTIDO.PRI : PARTIDO.PAN,
      )
      const { paridad, registro } = evaluar(distritos)
      expect(registro(PARTIDO.PRI).distritos).toHaveLength(15)
      expect(paridad('Candidatura Común PAN-PRI').cumple).toBe(true)
      const pri = paridad('PRI: paridad global')
      expect(pri.cumple).toBe(true)
      expect(pri.mensaje).toContain('PRI no postula distritos por su cuenta')
      expect(pri.mensaje).toContain('8 de 15')
    })

    it('si el convenio no llega, el partido sin postulaciones propias tampoco', () => {
      // Coincidir con el convenio no es estar exento. Una nota siempre cumplida,
      // como la de la coalición total, marcaría en verde una paridad que falta.
      const distritos = repartir(tablero('HHHHHHHHH MMMMMM', {}, comun), (p) =>
        p <= 8 ? PARTIDO.PRI : PARTIDO.PAN,
      )
      const { paridad } = evaluar(distritos)
      expect(paridad('Candidatura Común PAN-PRI').cumple).toBe(false)
      expect(paridad('PRI: paridad global').cumple).toBe(false)
      expect(paridad('PAN: paridad global').cumple).toBe(false)
    })

    it('en candidatura común parcial suma el convenio y lo que postula por su cuenta', () => {
      // Doce en el convenio, con seis mujeres. Los tres de fuera los postula PAN
      // con hombres y PRI los declina. El convenio cumple, PRI coincide con él y
      // PAN queda por debajo de su mínimo por sus postulaciones propias.
      const distritos = priDeclina(
        repartir(tablero('MMMHHHMM MHHHHHH', {}, comun), (p) =>
          p > 12 ? 'fuera' : p <= 6 ? PARTIDO.PRI : PARTIDO.PAN,
        ),
      )
      const { paridad, registro } = evaluar(distritos)
      expect(paridad('Candidatura Común PAN-PRI').cumple).toBe(true)

      expect(registro(PARTIDO.PAN).distritos).toHaveLength(15)
      const pan = paridad('PAN: paridad global')
      expect(pan.cumple).toBe(false)
      expect(pan.mensaje).toContain('Cuenta todas las candidaturas del convenio y 3 distritos que PAN')

      expect(registro(PARTIDO.PRI).distritos).toHaveLength(12)
      const pri = paridad('PRI: paridad global')
      expect(pri.cumple).toBe(true)
      expect(pri.mensaje).toContain('PRI no postula distritos por su cuenta')
    })

    it('la coalición parcial cuenta el convenio entero, igual que la común', () => {
      // El convenio no se reparte por siglado en ninguna de las dos figuras: si
      // el convenio lleva diez mujeres, las diez cuentan para cada integrante.
      // Doce distritos en convenio —seis siglados a cada uno— y tres fuera que
      // solo postula el PAN: su registro son los doce más esos tres.
      const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)
      const distritos = priDeclina(
        repartir(tablero('MMMHHHMM MHHHHHH', {}, alianza), (p) =>
          p > 12 ? 'fuera' : p <= 6 ? PARTIDO.PRI : PARTIDO.PAN,
        ),
      )
      const { paridad, registro } = evaluar(distritos, alianza)
      expect(registro(PARTIDO.PAN).distritos).toHaveLength(15)
      expect(registro(PARTIDO.PAN).convenioCompleto).toEqual({ propias: 3 })
      // El PRI declinó los de fuera, así que el suyo es el convenio y nada más.
      expect(registro(PARTIDO.PRI).distritos).toHaveLength(12)
      expect(paridad('PRI: paridad global').mensaje).toContain(
        'Cuenta todas las candidaturas del convenio',
      )
    })

    it('el encabezado de la Lista «A» mira el mismo universo', () => {
      // El 53.6 y el 53.7 cuentan las postulaciones de mayoría relativa de cada
      // partido, y en candidatura común cada integrante postula todas las comunes.
      const distritos = repartir(tablero('MHHHHHHH MMMMMMM', {}, comun), (p) =>
        p <= 8 ? PARTIDO.PRI : PARTIDO.PAN,
      )
      const { estado } = evaluar(distritos)
      const pri = ambitosRP(estado).find((a) => a.partido === PARTIDO.PRI)!
      expect(pri.distritosMR).toHaveLength(15)
    })
  })

  it('en coalición total el encabezado de cada Lista «A» mira la coalición, no el siglado', () => {
    // Coalición con 8 mujeres y 7 hombres. PAN sigla 8 distritos con 2 mujeres;
    // PRI, 7 con 6 mujeres. Por siglado, PAN encabezaría con mujer y PRI con
    // hombre. Pero en coalición total el siglado es un acuerdo interno: los dos
    // parten del 8-7 de la coalición y encabezan con hombre.
    const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)
    const distritos = repartir(tablero('MMHHHHHH MMMMMMH', {}, alianza), (p) =>
      p <= 8 ? PARTIDO.PAN : PARTIDO.PRI,
    )
    const estado = simulacion(distritos, [lista(PARTIDO.PAN, 'MHMHM'), lista(PARTIDO.PRI, 'MHMHM')], alianza)
    for (const ambito of ambitosRP(estado)) {
      expect(ambito.distritosMR).toHaveLength(15)
      expect(generoSubrepresentado(ambito.distritosMR)).toBe('Hombre')
      const encabezado = encabezadoCompensatorioRP(ambito)
      expect(encabezado.cumple).toBe(false)
      expect(encabezado.mensaje).toContain('la Coalición PAN-PRI')
    }
  })

  it('el partido que compite solo la mide una vez, no dos', () => {
    const resultados = ambitosDe(simulacion(tablero('MMMHH MMMHH MMHHH'))).flatMap((a) => evaluarMR(a))
    expect(resultados.filter((r) => r.regla.startsWith('Paridad general'))).toHaveLength(1)
  })

  it('unifica siglados y distritos fuera del convenio en un solo registro', () => {
    const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)
    // PRI sigla las ocho primeras posiciones; las siete restantes van fuera del
    // convenio, así que también las postula. Su universo es de quince.
    const distritos = repartir(tablero('MMMMHHHH HHHHHHH', {}, alianza), (p) =>
      p <= 8 ? PARTIDO.PRI : 'fuera',
    )
    const pri = ambitosDe(simulacion(distritos, [], alianza)).find(
      (a) => a.tipo === 'consolidado' && a.partido === PARTIDO.PRI,
    )!
    expect(pri.distritos).toHaveLength(15)
    expect(paridadGeneral(pri).mensaje).toContain('mínimo de 7')
  })
})

describe('paridad de bloques', () => {
  it('ajusta el máximo por género al tamaño del bloque', () => {
    const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)
    // Siete distritos fuera del convenio: bloques de 3, 2 y 2, con máximos 2, 1 y 1.
    const conMujeres = repartir(tablero('MMMMMMMMMMMMMMM', {}, alianza), (p) =>
      p <= 8 ? PARTIDO.PRI : 'fuera',
    )
    const huerfanos = ambitosDe(simulacion(conMujeres, [], alianza)).find(
      (a) => a.etiqueta === 'PAN: postulaciones en lo individual',
    )!
    const alta = regla(paridadBloques(huerfanos), 'Paridad del bloque Alta')
    expect(alta.gravedad).toBe('sustitucion')
    expect(alta.mensaje).toContain('en un bloque de 3 el máximo por género es 2')
  })

  it('acepta el reparto 3-2 y 2-3 en los tres bloques', () => {
    const resultados = paridadBloques(ambitoDe(tablero('MMMHH HHMMM MMHHH')))
    expect(resultados.every((r) => r.cumple)).toBe(true)
  })

  it('es infracción en cuanto un género llega a cuatro en un bloque', () => {
    const bloqueAlta = regla(paridadBloques(ambitoDe(tablero('MMMMH HHMMM MMHHH'))), 'Paridad del bloque Alta')
    expect(bloqueAlta.gravedad).toBe('sustitucion')
    expect(bloqueAlta.mensaje).toContain('máximo por género es 3')
  })

  it('es pendiente mientras el bloque tenga distritos sin asignar', () => {
    const bloqueMedia = regla(paridadBloques(ambitoDe(tablero('MMMHH ..... MMHHH'))), 'Paridad del bloque Media')
    expect(bloqueMedia.gravedad).toBe('por-completar')
  })
})

describe('liderazgo de bloque', () => {
  it('se satisface con una mujer en cualquiera de las posiciones 1, 6 u 11', () => {
    expect(liderazgoBloque(ambitoDe(tablero('HHHHH MHHHH HHHHH'))).cumple).toBe(true)
    expect(liderazgoBloque(ambitoDe(tablero('HHHHH HHHHH MHHHH'))).cumple).toBe(true)
  })

  it('ignora a las mujeres que no están en la cabeza del bloque', () => {
    expect(liderazgoBloque(ambitoDe(tablero('HMMMM HMMMM HMMHH'))).cumple).toBe(false)
  })

  it('no cuenta mujeres en el bloque: mira la posición 1, 6 y 11', () => {
    // Los dos sentidos de «encabezar» en un solo tablero. Los bloques Alta y
    // Media tienen mayoría de fórmulas encabezadas por mujeres —4 de 5 cada
    // uno—, así que el 28.4 se satisface; pero las tres cabezas de bloque son
    // hombres, así que el 28.1 no.
    const ambito = ambitoDe(tablero('HMMMM HMMMM HMMHH'))
    expect(mayoriaBloqueImpar(ambito).cumple).toBe(true)
    const resultado = liderazgoBloque(ambito)
    expect(resultado.gravedad).toBe('sustitucion')
    expect(resultado.mensaje).toContain('Basta cambiar una')
  })

  it('se satisface con la cabeza aunque el resto del bloque sean hombres', () => {
    // El recíproco: una sola mujer, colocada en la posición 11, cumple el 28.1.
    const resultado = liderazgoBloque(ambitoDe(tablero('HHHHH HHHHH MHHHH')))
    expect(resultado.cumple).toBe(true)
    expect(resultado.mensaje).toContain('bloque Baja')
  })

  it('es infracción solo cuando las tres cabezas ya están ocupadas por hombres', () => {
    expect(liderazgoBloque(ambitoDe(tablero('HHHHH HHHHH HHHHH'))).gravedad).toBe('sustitucion')
    expect(liderazgoBloque(ambitoDe(tablero('HHHHH HHHHH .....'))).gravedad).toBe('por-completar')
  })
})

describe('mayoría femenina en bloques impares', () => {
  const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)

  /** El tablero individual del PAN con `cuantos` huérfanos y las fórmulas dadas. */
  function huerfanosPAN(cuantos: number, formulas: Record<number, TokenFormula> = {}) {
    const primero = 15 - cuantos + 1
    const base = repartir(tablero('...............', {}, alianza), (p) =>
      p >= primero ? 'fuera' : PARTIDO.PRI,
    )
    const orden = ambitosDe(simulacion(base, [], alianza)).find(
      (a) => a.etiqueta === 'PAN: postulaciones en lo individual',
    )!
    const idPorPosicion = new Map(
      orden.distritos.map((d) => [d.posicion_rentabilidad, d.id_distrito]),
    )
    const distritos = base.map((d) => {
      if (d.postulacion.modo !== 'fuera') return d
      const posicion = [...idPorPosicion.entries()].find(([, id]) => id === d.id_distrito)?.[0]
      const formula = posicion ? formulas[posicion] : undefined
      return formula
        ? { ...d, postulacion: { modo: 'fuera' as const, formulas: { [PARTIDO.PAN]: formula } } }
        : d
    })
    return ambitosDe(simulacion(distritos, [], alianza)).find(
      (a) => a.etiqueta === 'PAN: postulaciones en lo individual',
    )!
  }

  const M = () => formula(perfil('Mujer'))
  const H = () => formula(perfil('Hombre'))

  it('exige mayoría en dos bloques cuando los tres son impares', () => {
    // Nueve distritos reparten 3-3-3: los tres impares, mayoría de 2 en cada uno.
    const dosBloques = mayoriaBloqueImpar(
      huerfanosPAN(9, { 1: M(), 2: M(), 3: H(), 4: M(), 5: M(), 6: H(), 7: H(), 8: H(), 9: H() }),
    )
    expect(dosBloques.cumple).toBe(true)
    expect(dosBloques.mensaje).toContain('2 de los 3')

    const unoSolo = mayoriaBloqueImpar(
      huerfanosPAN(9, { 1: M(), 2: M(), 3: H(), 4: M(), 5: H(), 6: H(), 7: H(), 8: H(), 9: H() }),
    )
    expect(unoSolo.cumple).toBe(false)
    expect(unoSolo.mensaje).toContain('Los tres bloques son impares, así que dos deben')
  })

  it('el 28.4 sigue en los tableros de 3 y 9, que también forman tres bloques impares', () => {
    for (const cuantos of [3, 9]) {
      const reglas = evaluarMR(huerfanosPAN(cuantos)).map((r) => r.regla)
      expect(reglas).toContain('Mayoría de fórmulas encabezadas por mujeres en bloques impares')
      expect(reglas).not.toContain('Bloque encabezado por fórmula integrada por mujeres')
    }
  })

  it('con los quince distritos rige el 28.1 y no el 28.4, por criterio del Consejo', () => {
    // Criterio del Consejo General del 14 de diciembre de 2026: el 28.4 y el 28.5
    // cubren los tableros parciales; el de quince lo cubre el 28.1.
    const completo = ambitoDe(tablero('MMMHH MMHHH MMHHH'))
    const reglas = evaluarMR(completo).map((r) => r.regla)
    expect(reglas).toContain('Bloque encabezado por fórmula integrada por mujeres')
    expect(reglas).not.toContain('Mayoría de fórmulas encabezadas por mujeres en bloques impares')
  })

  it('siete mujeres en 3-2-2 cumplen en el tablero de quince', () => {
    // Antes del relevo, el 28.4 pedía dos bloques con tres y forzaba la octava.
    const ambitos = ambitosDe(simulacion(tablero('MMMHH MMHHH MMHHH')))
    const tableroPAN = ambitos.find((a) => a.tipo === 'tablero')!
    const registroPAN = ambitos.find((a) => a.tipo === 'consolidado')!
    const fallidas = [...evaluarMR(tableroPAN), ...evaluarMR(registroPAN)]
      .filter((r) => !r.cumple)
      .map((r) => r.regla)
    expect(fallidas).toEqual(['Medida compensatoria de personas jóvenes'])
  })

  it('el reparto sugerido de quince propone siete sin mayoría en bloques impares', () => {
    const acotado = { ...CRITERIOS_LEY, margenParidad: 'acotado' } as const
    const vacio = ambitoDe(tablero('...............'))
    const propuesta = repartoNecesario(vacio)
    expect(propuesta.irresolubles).toEqual([])
    expect(propuesta.faltan.Mujer).toBe(7)
    expect(repartoNecesario(vacio, acotado).faltan.Mujer).toBe(7)
  })

  it('exige mayoría en el único bloque impar, por la cláusula «o solo uno de ellos»', () => {
    // Siete distritos reparten 3-2-2: solo el bloque Alto es impar, y necesita 2.
    const sinMujeres = mayoriaBloqueImpar(huerfanosPAN(7, { 1: H(), 2: H(), 3: H() }))
    expect(sinMujeres.cumple).toBe(false)
    expect(sinMujeres.gravedad).toBe('sustitucion')
    expect(sinMujeres.mensaje).toContain('Alta (2 de 3)')

    const conDos = mayoriaBloqueImpar(huerfanosPAN(7, { 1: M(), 2: M(), 3: H() }))
    expect(conDos.cumple).toBe(true)
  })

  it('no basta una sola mujer en un bloque impar de tres', () => {
    expect(mayoriaBloqueImpar(huerfanosPAN(7, { 1: M(), 2: H(), 3: H() })).cumple).toBe(false)
  })

  it('no aplica con uno o dos distritos, que no conforman tres bloques', () => {
    // El 28.5 distribuye entre «los tres bloques que se conformen». Uno reparte
    // 1-0-0 y dos reparten 1-1-0: no se conforman tres. Exigir ahí la mayoría
    // obligaría a encabezar por mujer todo distrito que un partido postule
    // solo fuera del convenio.
    for (const ambito of [
      huerfanosPAN(1, { 1: H() }),
      huerfanosPAN(2, { 1: H(), 2: H() }),
      huerfanosPAN(2),
    ]) {
      const resultado = mayoriaBloqueImpar(ambito)
      expect(resultado.cumple, `${ambito.distritos.length} distritos`).toBe(true)
      expect(resultado.gravedad).toBeUndefined()
      expect(resultado.mensaje).toContain('no se conforman los tres bloques')
    }
  })

  it('vuelve a aplicar con tres distritos, donde ya se conforman', () => {
    // 1-1-1: los tres impares, así que dos deben llevar mayoría de mujeres.
    expect(mayoriaBloqueImpar(huerfanosPAN(3, { 1: H(), 2: H(), 3: H() })).cumple).toBe(false)
    expect(mayoriaBloqueImpar(huerfanosPAN(3, { 1: M(), 2: H(), 3: H() })).cumple).toBe(false)
    expect(mayoriaBloqueImpar(huerfanosPAN(3, { 1: M(), 2: M(), 3: H() })).cumple).toBe(true)
  })

  it('no aplica cuando ningún bloque es impar', () => {
    // Seis distritos reparten 2-2-2.
    const resultado = mayoriaBloqueImpar(huerfanosPAN(6))
    expect(resultado.cumple).toBe(true)
    expect(resultado.mensaje).toContain('Ningún bloque')
  })
})

describe('blindaje de rentabilidad baja', () => {
  it('rechaza cualquier mujer en las posiciones 14 y 15', () => {
    const resultado = blindajeBaja(ambitoDe(tablero('MMMHH MMMHH HHHMH')))
    expect(resultado.gravedad).toBe('sustitucion')
    expect(resultado.implicados).toHaveLength(1)
  })

  it('admite perfiles no binarios ahí', () => {
    expect(blindajeBaja(ambitoDe(tablero('MMMHH MMMHH HHHNN'))).cumple).toBe(true)
  })

  it('el dictamen mira lo mismo que el rebote: la suplencia también cuenta', () => {
    // Posición 15 con `H-M`: encabeza hombre, así que la paridad la cuenta del
    // lado de los hombres, y aun así el 28.2 la rechaza.
    const conSuplenteMujer = ambitoDe(
      tablero('MMMHH MMMHH HHHHH', { 15: formula(perfil('Hombre'), perfil('Mujer')) }),
    )
    expect(blindajeBaja(conSuplenteMujer).cumple).toBe(false)
    expect(blindajeBaja(conSuplenteMujer).mensaje).toContain('candidaturas de mujeres')

    // Con la lectura restringida a quien encabeza, el mismo tablero cumple.
    const soloPropietaria = { ...CRITERIOS_LEY, alcanceMenorVotacion: 'propietaria' as const }
    expect(blindajeBaja(conSuplenteMujer, soloPropietaria).cumple).toBe(true)
  })
})

describe('cuotas', () => {
  it('exige cuando menos una fórmula joven completa', () => {
    expect(cuotaJoven(ambitoDe(tablero('HHHHH HHHHH HHHHH'))).gravedad).toBe('sustitucion')
    const conJoven = tablero('HHHHH HHHHH HHHHH', { 3: formula(JOVEN) })
    expect(cuotaJoven(ambitoDe(conJoven)).cumple).toBe(true)
  })

  it('una sola fórmula joven en el convenio libera a todos los integrantes', () => {
    const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)
    // Coalición total repartida 8-7, con una única fórmula joven en el convenio.
    const distritos = repartir(
      tablero('HHHHH HHHHH HHHHH', { 3: formula(JOVEN) }, alianza),
      (posicion) => (posicion % 2 === 1 ? PARTIDO.PRI : PARTIDO.PAN),
    )
    const resultados = evaluarSimulacion(simulacion(distritos, [], alianza))
    const joven = resultados.filter((r) => r.regla === 'Medida compensatoria de personas jóvenes')
    // Una sola evaluación, la del convenio, y cumplida. Ningún partido responde
    // por su cuenta: es el artículo 54.2.
    expect(joven).toHaveLength(1)
    expect(joven[0].alcance).toBe('Coalición PAN-PRI')
    expect(joven[0].cumple).toBe(true)
    expect(joven[0].mensaje).toContain('Cuenta para todos los integrantes')
  })

  describe('artículo 54.2 en coalición parcial', () => {
    const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)
    /** PRI sigla lo de dentro; los `cuantos` últimos quedan fuera del convenio. */
    function conFuera(cuantos: number, ajustes: Record<number, TokenFormula> = {}) {
      const primero = 15 - cuantos + 1
      return repartir(tablero('...............', ajustes, alianza), (p) =>
        p >= primero ? 'fuera' : PARTIDO.PRI,
      )
    }
    function joven(distritos: DistritoActivo[], alcance: string) {
      return ambitosDe(simulacion(distritos, [], alianza))
        .filter((a) => a.etiqueta === alcance)
        .map(cuotaJoven)[0]
    }
    function declina(distritos: DistritoActivo[], partido: IdPartido): DistritoActivo[] {
      return distritos.map((d) =>
        d.postulacion.modo === 'fuera'
          ? {
              ...d,
              postulacion: {
                modo: 'fuera' as const,
                formulas: { ...d.postulacion.formulas, [partido]: 'sin-postular' as const },
              },
            }
          : d,
      )
    }

    it('sin fórmula joven en el convenio, cada tablero individual debe una, sin proporción', () => {
      // El 54.2 manda cumplir «dicha postulación» en los registros fuera del
      // convenio: la del 54.1, cuando menos una, tenga el tablero los distritos
      // que tenga.
      const tableroPan = (cuantos: number) =>
        ambitosDe(simulacion(conFuera(cuantos), [], alianza)).find(
          (a) => a.etiqueta === 'PAN: postulaciones en lo individual',
        )!
      expect(minimoJovenes(tableroPan(11))).toBe(1)
      expect(minimoJovenes(tableroPan(7))).toBe(1)
      expect(minimoJovenes(tableroPan(2))).toBe(1)
      const pan = joven(conFuera(7), 'PAN: postulaciones en lo individual')
      expect(pan.cumple).toBe(false)
      expect(pan.mensaje).toContain('PAN debe postularla en sus distritos fuera del convenio')
    })

    it('con fórmula joven en el convenio, los tableros individuales no deben nada', () => {
      const distritos = conFuera(7, { 3: formula(JOVEN) })
      for (const alcance of [
        'Coalición PAN-PRI',
        'PAN: postulaciones en lo individual',
        'PRI: postulaciones en lo individual',
      ]) {
        expect(joven(distritos, alcance).cumple).toBe(true)
      }
      expect(joven(distritos, 'PAN: postulaciones en lo individual').mensaje).toContain(
        'Cumplida por la fórmula integrada por personas jóvenes del convenio',
      )
    })

    it('el convenio sin fórmula joven no incumple si todos postulan fuera', () => {
      // La obligación pasa a cada integrante, no se queda en el convenio.
      const convenio = joven(conFuera(7), 'Coalición PAN-PRI')
      expect(convenio.cumple).toBe(true)
      expect(convenio.mensaje).toContain('Cada integrante debe postularla')
    })

    it('si un integrante no postula fuera, la fórmula debe ir en el convenio', () => {
      // PRI declina los siete de fuera: no tiene registros donde cumplir.
      const distritos = declina(conFuera(7), PARTIDO.PRI)
      const convenio = joven(distritos, 'Coalición PAN-PRI')
      expect(convenio.cumple).toBe(false)
      expect(convenio.mensaje).toContain('PRI no postula fuera del convenio')
      // Una fórmula joven en el convenio resuelve a los dos.
      const resuelto = declina(conFuera(7, { 3: formula(JOVEN) }), PARTIDO.PRI)
      expect(joven(resuelto, 'Coalición PAN-PRI').cumple).toBe(true)
      expect(joven(resuelto, 'PAN: postulaciones en lo individual').cumple).toBe(true)
    })

    it('en coalición total el convenio siempre la exige', () => {
      const distritos = repartir(tablero('...............', {}, alianza), (p) =>
        p <= 8 ? PARTIDO.PRI : PARTIDO.PAN,
      )
      const convenio = joven(distritos, 'Coalición PAN-PRI')
      expect(convenio.cumple).toBe(false)
      expect(convenio.mensaje).not.toContain('no postula fuera')
    })
  })

  it('exige fórmula joven propia cuando el partido postula solo en once distritos', () => {
    const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)
    // Coalición flexible: cuatro en convenio, once huérfanos.
    const distritos = repartir(tablero('...............', {}, alianza), (p) =>
      p > 4 ? 'fuera' : PARTIDO.PRI,
    )
    const huerfanos = ambitosDe(simulacion(distritos, [], alianza)).find(
      (a) => a.etiqueta === 'PAN: postulaciones en lo individual',
    )!
    expect(huerfanos.distritos).toHaveLength(11)
    const resultado = cuotaJoven(huerfanos)
    expect(resultado.cumple).toBe(false)
    expect(resultado.mensaje).toContain('Falta 1')
  })

  it('nunca incumple: la medida del Distrito XV es optativa', () => {
    const sinIndigena = cuotaIndigena(ambitoDe(tablero('HHHHH HHHHH HHHHH')))
    expect(sinIndigena.cumple).toBe(true)
    expect(sinIndigena.gravedad).toBeUndefined()
    expect(sinIndigena.mensaje).toContain('optativo')

    const conIndigena = tablero('HHHHH HHHHH HHHHH', { [POSICION_XV_PAN]: formula(INDIGENA) })
    const acreditada = cuotaIndigena(ambitoDe(conIndigena))
    expect(acreditada.cumple).toBe(true)
    expect(acreditada.mensaje).toContain('acreditada')
  })

  it('advierte que el Distrito XV de PAN cae además en posición blindada', () => {
    const resultado = cuotaIndigena(ambitoDe(tablero('HHHHH HHHHH HHHHH')))
    expect(resultado.mensaje).toContain('menor porcentaje de votación')
  })

  it('no exige nada al ámbito que no incluye el Distrito XV', () => {
    const ambito = ambitoDe(
      tablero('...............').filter((d) => d.posicion_rentabilidad !== POSICION_XV_PAN),
    )
    expect(cuotaIndigena(ambito).cumple).toBe(true)
  })
})

describe('umbral de registro para RP', () => {
  const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)

  /** Reparte un convenio y llena de fórmulas los tableros indicados. */
  function conHuella(sigladosHasta: number, llenar: { convenio?: boolean; propios?: boolean }) {
    const base = repartir(tablero('...............', {}, alianza), (p) =>
      p > sigladosHasta ? 'fuera' : p % 2 === 1 ? PARTIDO.PRI : PARTIDO.PAN,
    )
    const distritos = base.map((d) => {
      if (d.postulacion.modo === 'convenio' && llenar.convenio) {
        return { ...d, postulacion: { ...d.postulacion, formula: formula(perfil('Hombre')) } }
      }
      if (d.postulacion.modo === 'fuera' && llenar.propios) {
        return {
          ...d,
          postulacion: {
            modo: 'fuera' as const,
            formulas: { [PARTIDO.PAN]: formula(perfil('Hombre')), [PARTIDO.PRI]: formula(perfil('Hombre')) },
          },
        }
      }
      return d
    })
    return ambitosDe(simulacion(distritos, [], alianza))
  }

  it('cuenta todo el convenio, no solo lo que el partido sigló', () => {
    // Convenio de 12 repartido 6-6, con los 12 llenos. El PAN sigló 6, pero
    // postula en los 12: la huella supera el mínimo sin tocar los huérfanos.
    const resultado = umbralRegistroRP(conHuella(12, { convenio: true }), PARTIDO.PAN)
    expect(resultado.cumple).toBe(true)
    expect(resultado.mensaje).toContain('postula en 12 distritos')
    expect(resultado.mensaje).toContain('12 por convenio y 0 por su cuenta')
  })

  it('suma los distritos que el partido postula por su cuenta', () => {
    // Coalición flexible: 4 en convenio y 11 huérfanos. Ni una ni otros bastan
    // por separado; juntos dan 15.
    const soloConvenio = umbralRegistroRP(conHuella(4, { convenio: true }), PARTIDO.PAN)
    expect(soloConvenio.cumple).toBe(false)
    expect(soloConvenio.mensaje).toContain('faltan 7')

    const completo = umbralRegistroRP(conHuella(4, { convenio: true, propios: true }), PARTIDO.PAN)
    expect(completo.cumple).toBe(true)
    expect(completo.mensaje).toContain('4 por convenio y 11 por su cuenta')
  })

  it('nunca queda por debajo de lo alcanzable: la huella llega a quince', () => {
    // El defecto anterior medía sobre lo siglado, y con 12 repartidos 6-6 ningún
    // integrante podía pasar de 9. La regla era insatisfacible.
    for (const partido of [PARTIDO.PRI, PARTIDO.PAN] as const) {
      const resultado = umbralRegistroRP(conHuella(12, { convenio: true, propios: true }), partido)
      expect(resultado.cumple).toBe(true)
      expect(resultado.mensaje).toContain('postula en 15 distritos')
    }
  })

  it('se agrupa con la Lista "A", que es lo que habilita', () => {
    const resultado = umbralRegistroRP(conHuella(12, { convenio: true }), PARTIDO.PAN)
    expect(resultado.alcance).toBe('PAN: Lista "A"')
    expect(resultado.ambito).toBe('RP')
  })

  it('para un partido que compite solo cuenta sus quince distritos', () => {
    const ambitos = ambitosDe(simulacion(tablero('HHHHH HHHHH H....')))
    const resultado = umbralRegistroRP(ambitos, PARTIDO.PAN)
    expect(resultado.cumple).toBe(true)
    expect(resultado.mensaje).toContain('postula en 11 distritos')
  })

  it('no habla de convenio ni de siglado a quien no tiene convenio', () => {
    // Quien compite solo no sigla nada: todo lo que postula es suyo. El desglose
    // «11 por convenio» y la aclaración del siglado solo caben en una alianza.
    const solo = umbralRegistroRP(ambitosDe(simulacion(tablero('HHHHH HHHHH H....'))), PARTIDO.PAN)
    expect(solo.mensaje).not.toContain('convenio')
    expect(solo.mensaje).not.toContain('siglado')

    // En coalición sí, que es donde la distinción postular/siglar hace falta.
    const enAlianza = umbralRegistroRP(conHuella(12, { convenio: true }), PARTIDO.PAN)
    expect(enAlianza.mensaje).toContain('12 por convenio y 0 por su cuenta')
    expect(enAlianza.mensaje).toContain('sin importar el siglado')
  })

  it('es pendiente mientras falten distritos por llenar, nunca infracción', () => {
    const ambitos = ambitosDe(simulacion(tablero('HHHHH HHHHH .....')))
    const resultado = umbralRegistroRP(ambitos, PARTIDO.PAN)
    expect(resultado.cumple).toBe(false)
    expect(resultado.gravedad).toBe('por-completar')
    // «falta 1», no «faltan 1»: la concordancia se resuelve siempre (T-05).
    expect(resultado.mensaje).toContain('falta 1 para el mínimo')
  })

  // ── Postular en menos de once es una decisión, no un hueco ───────────────

  /** Un partido que compite solo y postula únicamente en `cuantos` distritos. */
  function postulaEn(cuantos: number, posicionesRP: (TokenFormula | null)[] = []) {
    const distritos = retirar(
      tablero('H'.repeat(cuantos) + '.'.repeat(TOTAL_DISTRITOS - cuantos)),
      Array.from({ length: TOTAL_DISTRITOS - cuantos }, (_, i) => TOTAL_DISTRITOS - i),
    )
    const listas = posicionesRP.length
      ? [{ partido: PARTIDO.PAN, posiciones: posicionesRP }]
      : []
    return simulacion(distritos, listas)
  }

  it('distingue el alcance de la postulación del llenado del tablero', () => {
    // Diez distritos llenos y diez a medio llenar dan el mismo veredicto: lo que
    // decide el acceso es dónde se postula, no cuánto se ha capturado.
    const lleno = accesoRP(ambitosDe(postulaEn(10)), PARTIDO.PAN)
    expect(lleno).toMatchObject({ estado: 'sin-derecho', abarcados: 10, registradas: 10 })

    const vacio = accesoRP(
      ambitosDe(simulacion(retirar(tablero('...............'), [11, 12, 13, 14, 15]))),
      PARTIDO.PAN,
    )
    expect(vacio).toMatchObject({ estado: 'sin-derecho', abarcados: 10, registradas: 0 })
  })

  it('los tres estados dependen de abarcados primero y de registradas después', () => {
    const estadoDe_ = (n: number) => accesoRP(ambitosDe(postulaEn(n)), PARTIDO.PAN).estado
    expect(estadoDe_(10)).toBe('sin-derecho')
    expect(estadoDe_(11)).toBe('acreditado')

    // Alcance de sobra, tablero a medias: pendiente, no sin-derecho.
    const aMedias = ambitosDe(simulacion(tablero('HHHHH HHHHH .....')))
    expect(accesoRP(aMedias, PARTIDO.PAN).estado).toBe('pendiente')
  })

  it('postular en menos de once cumple: la MR es válida y no hay nada que reparar', () => {
    // Once no es un mínimo de registro. Quien postula en diez distritos tomó una
    // decisión, y el dictamen no tiene por qué impedirle cerrar.
    const resultado = umbralRegistroRP(ambitosDe(postulaEn(10)), PARTIDO.PAN, 0)
    expect(resultado.cumple).toBe(true)
    expect(resultado.gravedad).toBeUndefined()
    expect(resultado.mensaje).toContain('No tiene derecho a Lista')
    expect(resultado.mensaje).toContain('Su postulación de mayoría relativa es válida')
  })

  it('no deja cerrar una Lista "A" a la que no se tiene derecho', () => {
    const resultado = umbralRegistroRP(ambitosDe(postulaEn(10)), PARTIDO.PAN, 2)
    expect(resultado.cumple).toBe(false)
    expect(resultado.gravedad).toBe('sustitucion')
    expect(resultado.mensaje).toContain('2 fórmulas en su Lista')
  })

  it('un tablero de diez sin Lista "A" es cerrable de punta a punta', () => {
    // La prueba de fondo: antes el umbral bloqueaba el cierre de una postulación
    // perfectamente legal. Diez distritos se reparten 4-3-3 y admiten un acomodo
    // que cumple todo lo demás, así que lo único que podía estorbar era esto.
    const distritos = retirar(tablero('...............'), [11, 12, 13, 14, 15])
    const conReparto = aplicar(distritos, repartoNecesario(ambitoDe(distritos)))
    const resultados = evaluarSimulacion(simulacion(conReparto))

    expect(resultados.filter((r) => !r.cumple).map((r) => r.regla)).toEqual([])
    expect(esCerrable(resultados)).toBe(true)
  })

  it('sustituye las reglas de la Lista "A" por una que dice por qué no se evalúan', () => {
    const conLista = postulaEn(10, [null, null, null, null, null])
    const reglas = ambitosRP(conLista).flatMap((a) => evaluarListaRP(a))

    expect(reglas.map((r) => r.regla)).toEqual(['Reglas de integración de la Lista "A"'])
    expect(reglas[0].cumple).toBe(true)
    expect(reglas[0].mensaje).toContain('No se evalúan')

    // Con derecho vuelven las tres de siempre.
    const conDerecho = simulacion(tablero('HHHHH HHHHH HHHHH'), [
      { partido: PARTIDO.PAN, posiciones: [null, null, null, null, null] },
    ])
    expect(ambitosRP(conDerecho).flatMap((a) => evaluarListaRP(a))).toHaveLength(3)
  })

  it('en coalición el acceso se mide por la huella, no por lo siglado', () => {
    // El PAN sigla 6 de un convenio de 12: sigue teniendo derecho a Lista "A".
    const ambito = ambitosRP(
      simulacion(
        repartir(tablero('...............', {}, alianza), (p) =>
          p > 12 ? 'fuera' : p % 2 === 1 ? PARTIDO.PRI : PARTIDO.PAN,
        ),
        [{ partido: PARTIDO.PAN, posiciones: [null, null, null, null, null] }],
        alianza,
      ),
    )[0]

    expect(ambito.acceso.abarcados).toBe(15)
    expect(ambito.acceso.estado).not.toBe('sin-derecho')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Representación proporcional
// ─────────────────────────────────────────────────────────────────────────────

const MR_MAYORIA_HOMBRES = tablero('HHHHH HHHHH MMMHH')

/** Doce distritos asignados, seis y seis: la MR no subrepresenta a nadie. */
const MR_EN_EQUIVALENCIA = 'MMMHH MMHH. M..HH'

function ambitoRP(patronMR: string, patronLista: string, ajustes: Record<number, TokenFormula> = {}) {
  const estado = simulacion(tablero(patronMR), [lista(PARTIDO.PAN, patronLista, ajustes)])
  return ambitosRP(estado)[0]
}

describe('alternancia de la Lista "A"', () => {
  it('acepta la cremallera completa', () => {
    expect(alternanciaRP(ambitoRP('HHHHH HHHHH HHHHH', 'MHMHM')).cumple).toBe(true)
    expect(alternanciaRP(ambitoRP('HHHHH HHHHH HHHHH', 'HMHMH')).cumple).toBe(true)
  })

  it('es infracción en cuanto dos fórmulas exigen encabezados opuestos', () => {
    const resultado = alternanciaRP(ambitoRP('HHHHH HHHHH HHHHH', 'MMHMH'))
    expect(resultado.gravedad).toBe('sustitucion')
  })

  it('señala la fórmula desalineada, no a las que ya alternaban entre sí', () => {
    // MMHMH alterna limpio a partir de la posición 2: la que sobra es la 1.
    expect(alternanciaRP(ambitoRP('HHHHH HHHHH HHHHH', 'MMHMH')).implicados).toEqual([1])
    expect(alternanciaRP(ambitoRP('HHHHH HHHHH HHHHH', 'HMHMM')).implicados).toEqual([5])
  })

  it('detecta el conflicto aunque las fórmulas no sean contiguas', () => {
    expect(alternanciaRP(ambitoRP('HHHHH HHHHH HHHHH', 'M..M.')).gravedad).toBe('sustitucion')
    expect(alternanciaRP(ambitoRP('HHHHH HHHHH HHHHH', 'M..H.')).gravedad).toBe('por-completar')
  })

  it('cuenta los perfiles no binarios como hombres', () => {
    expect(alternanciaRP(ambitoRP('HHHHH HHHHH HHHHH', 'NMNMN')).cumple).toBe(true)
  })
})

describe('encabezado compensatorio', () => {
  it('exige que encabece el género subrepresentado en la MR del partido', () => {
    expect(generoSubrepresentado(evaluados(MR_MAYORIA_HOMBRES))).toBe('Mujer')
    const resultado = encabezadoCompensatorioRP(ambitoRP('HHHHH HHHHH MMMHH', 'HMHMH'))
    expect(resultado.cumple).toBe(false)
    expect(resultado.gravedad).toBe('sustitucion')
    expect(encabezadoCompensatorioRP(ambitoRP('HHHHH HHHHH MMMHH', 'MHMHM')).cumple).toBe(true)
  })

  it('deja libre el encabezado cuando la MR está en equivalencia', () => {
    expect(generoSubrepresentado(evaluados(tablero(MR_EN_EQUIVALENCIA)))).toBeNull()
    expect(encabezadoCompensatorioRP(ambitoRP(MR_EN_EQUIVALENCIA, 'HMHMH')).cumple).toBe(true)
    expect(encabezadoCompensatorioRP(ambitoRP(MR_EN_EQUIVALENCIA, 'MHMHM')).cumple).toBe(true)
  })

  it('deja libre el encabezado mientras el convenio no tenga ninguna fórmula', () => {
    const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)
    const estado = simulacion(
      repartir(tablero('...............', {}, alianza), () => PARTIDO.PAN),
      [lista(PARTIDO.PRI, 'MHMHM')],
      alianza,
    )
    const resultado = encabezadoCompensatorioRP(ambitosRP(estado)[0])
    expect(resultado.cumple).toBe(true)
    expect(resultado.mensaje).toContain('libre determinación')
  })

  it('obliga al integrante que sigló cero distritos, porque postula en todo el convenio', () => {
    // Lo que decide el encabezado no es lo que el partido sigla, sino lo que
    // postula: firmar el convenio es postular en todos sus distritos. El PRI no
    // sigla ninguno y aun así le obliga la mayoría femenina del conjunto.
    const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)
    const estado = simulacion(
      repartir(tablero('MMMMM MMMHH HHHHH', {}, alianza), () => PARTIDO.PAN),
      [lista(PARTIDO.PRI, 'MHMHM')],
      alianza,
    )
    const resultado = encabezadoCompensatorioRP(ambitosRP(estado)[0])
    expect(resultado.cumple).toBe(false)
    expect(resultado.mensaje).toContain('el masculino')
  })

  it('los socios de un convenio no pueden exigirse encabezados distintos', () => {
    // Once distritos siglados 5 al PAN y 6 al PRI, con seis mujeres en total:
    // el convenio está en mayoría femenina y los dos deben encabezar con
    // hombre. Medido sobre lo siglado, al PRI le salían tres de seis —una
    // equivalencia que no existe— y quedaba libre de elegir.
    const alianza = coalicion(PARTIDO.PAN, PARTIDO.PRI)
    const once = retirar(
      repartir(tablero('MMMHH MMMHH H....', {}, alianza), (p) =>
        p <= 5 ? PARTIDO.PAN : PARTIDO.PRI,
      ),
      [12, 13, 14, 15],
    )
    const estado = simulacion(
      once,
      alianza.integrantes.map((partido) => lista(partido, '.....')),
      alianza,
    )

    for (const ambito of ambitosRP(estado)) {
      expect(ambito.distritosMR, siglasDe(ambito.partido)).toHaveLength(11)
      expect(generoSubrepresentado(ambito.distritosMR), siglasDe(ambito.partido)).toBe('Hombre')
    }
  })

  it('es pendiente mientras queden distritos de MR por asignar', () => {
    const resultado = encabezadoCompensatorioRP(ambitoRP('HHHHH HHHHH MMM..', 'HMHMH'))
    expect(resultado.gravedad).toBe('por-completar')
    // El mensaje enuncia el hecho que lo mantiene pendiente. Antes decía
    // «todavía es subsanable», que anticipaba el desenlace en vez de informarlo.
    expect(resultado.mensaje).toContain('Quedan distritos de mayoría relativa por asignar')
  })
})

describe('cuota de inclusión en RP', () => {
  const conCuota = formula(perfil('Mujer', { accionAfirmativa: 'Discapacidad' }))

  it('se satisface con una fórmula acreditada en las tres primeras posiciones', () => {
    expect(accionAfirmativaRP(ambitoRP('HHHHH HHHHH HHHHH', 'HMHMH', { 2: conCuota })).cumple).toBe(true)
  })

  it('admite los cuatro grupos que la norma enumera, y solo esos', () => {
    const admitidos = ['Discapacidad', 'Diversidad Sexual', 'Adulto Mayor', 'Migrante'] as const
    for (const grupo of admitidos) {
      expect(acreditaInclusionRP(formula(perfil('Mujer', { accionAfirmativa: grupo })))).toBe(true)
    }
    // La adscripción indígena y la juventud se atienden territorialmente en MR.
    expect(acreditaInclusionRP(formula(perfil('Mujer', { accionAfirmativa: 'Indígena' })))).toBe(false)
    expect(acreditaInclusionRP(formula(JOVEN))).toBe(false)
  })

  it('no da por acreditada una fórmula indígena en el tramo 1-3', () => {
    const indigena = formula(perfil('Mujer', { accionAfirmativa: 'Indígena' }))
    const resultado = accionAfirmativaRP(ambitoRP('HHHHH HHHHH HHHHH', 'HMHMH', { 2: indigena }))
    expect(resultado.cumple).toBe(false)
    expect(resultado.gravedad).toBe('sustitucion')
  })

  it('no admite la acreditada en la posición 4', () => {
    const resultado = accionAfirmativaRP(ambitoRP('HHHHH HHHHH HHHHH', 'HMHMH', { 4: conCuota }))
    expect(resultado.cumple).toBe(false)
    expect(resultado.gravedad).toBe('sustitucion')
  })

  it('es pendiente mientras el tramo 1-3 esté incompleto', () => {
    expect(accionAfirmativaRP(ambitoRP('HHHHH HHHHH HHHHH', 'HM...')).gravedad).toBe('por-completar')
  })
})

describe('admisión en la Lista "A"', () => {
  it('rechaza la fórmula que rompe la cremallera', () => {
    const ambito = ambitoRP('HHHHH HHHHH HHHHH', 'M....')
    expect(admiteEnListaRP(ambito, 2, formula(perfil('Mujer')))?.gravedad).toBe('sustitucion')
    expect(admiteEnListaRP(ambito, 2, formula(perfil('Hombre')))).toBeNull()
  })

  it('rechaza el encabezado que contradice la compensación con la MR cerrada', () => {
    const ambito = ambitoRP('HHHHH HHHHH MMMHH', '.....')
    expect(admiteEnListaRP(ambito, 1, formula(perfil('Hombre')))?.gravedad).toBe('sustitucion')
    expect(admiteEnListaRP(ambito, 1, formula(perfil('Mujer')))).toBeNull()
  })

  it('no rebota el encabezado mientras la MR siga abierta', () => {
    const ambito = ambitoRP('HHHHH HHHHH MMM..', '.....')
    expect(admiteEnListaRP(ambito, 1, formula(perfil('Hombre')))).toBeNull()
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Dictamen completo
// ─────────────────────────────────────────────────────────────────────────────

describe('dictamen', () => {
  const distritos = tablero('MMMHH MMMHH MMHHH', {
    5: formula(JOVEN),
    [POSICION_XV_PAN]: formula(INDIGENA),
  })
  const listaValida = lista(PARTIDO.PAN, 'HMHMH', {
    2: formula(perfil('Mujer', { accionAfirmativa: 'Discapacidad' })),
  })

  it('cierra una postulación que satisface las quince reglas', () => {
    const resultados = evaluarSimulacion(simulacion(distritos, [listaValida]))
    const incumplidas = resultados.filter((r) => !r.cumple)
    expect(incumplidas.map((r) => `${r.alcance}: ${r.regla}`)).toEqual([])
    expect(esCerrable(resultados)).toBe(true)
  })

  it('cierra aunque el Distrito XV no lleve fórmula indígena', () => {
    // Antes esto bloqueaba el cierre. El artículo 56.1 dice «podrán», así
    // que no postular la medida no impide el registro.
    const sinIndigena = tablero('MMMHH MMMHH MMHHH', { 5: formula(JOVEN) })
    const resultados = evaluarSimulacion(simulacion(sinIndigena, [listaValida]))
    expect(regla(resultados, 'Medida compensatoria de personas indígenas').cumple).toBe(true)
    expect(esCerrable(resultados)).toBe(true)
  })

  it('no reprocha nada a las fórmulas mixtas que ocupan distritos ordinarios', () => {
    const mixtas = tablero('MMMHH MMMHH MMHHH', {
      1: formula(perfil('Mujer', { accionAfirmativa: 'Migrante' }), perfil('Mujer')),
      5: formula(JOVEN),
      [POSICION_XV_PAN]: formula(INDIGENA),
    })
    expect(evaluarTokens(simulacion(mixtas, []))).toEqual([])
    expect(esCerrable(evaluarSimulacion(simulacion(mixtas, [listaValida])))).toBe(true)
  })

  it('no cierra si falta cualquier pieza, aunque no haya infracción', () => {
    const sinJoven = tablero('MMMHH MMMHH MMHHH', { [POSICION_XV_PAN]: formula(INDIGENA) })
    const resultados = evaluarSimulacion(simulacion(sinJoven, [listaValida]))
    expect(esCerrable(resultados)).toBe(false)
    expect(regla(resultados, 'Medida compensatoria de personas jóvenes').cumple).toBe(false)
  })

  it('separa lo irreparable de lo que todavía se puede corregir', () => {
    const aMedias = tablero('MMMHH ..... .....')
    const resultados = evaluarSimulacion(simulacion(aMedias, [lista(PARTIDO.PAN, '.....')]))
    expect(requierenSustitucion(resultados)).toEqual([])
    expect(porCompletar(resultados).length).toBeGreaterThan(0)
  })

  it('denuncia una fórmula mal armada que llegó desde fuera de la interfaz', () => {
    const corrupto = tablero('MMMHH MMMHH MMHHH', {
      1: formula(perfil('Mujer'), perfil('Hombre')),
    })
    const resultados = evaluarTokens(simulacion(corrupto, []))
    expect(resultados).toHaveLength(1)
    expect(resultados[0].alcance).toMatch(/^Distrito /)
    expect(resultados[0].gravedad).toBe('sustitucion')
  })

  it('emite un dictamen por cada Lista "A" de la alianza', () => {
    const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)
    const estado = simulacion(
      repartir(tablero('...............', {}, alianza), (p) => (p % 2 === 1 ? PARTIDO.PRI : PARTIDO.PAN)),
      // En orden de registro, como las crea el store con `listasVacias`.
      [lista(PARTIDO.PAN, '.....'), lista(PARTIDO.PRI, '.....')],
      alianza,
    )
    const alcances = new Set(
      evaluarSimulacion(estado)
        .filter((r) => r.ambito === 'RP')
        .map((r) => r.alcance),
    )
    expect([...alcances]).toEqual(['PAN: Lista "A"', 'PRI: Lista "A"'])
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Recuento
// ─────────────────────────────────────────────────────────────────────────────

describe('recuento de fórmulas y candidaturas', () => {
  const MUJER = perfil('Mujer')
  const HOMBRE = perfil('Hombre')
  const NO_BINARIO = perfil('No Binario')
  const DISCAPACIDAD = perfil('Mujer', { accionAfirmativa: 'Discapacidad' })

  it('cuenta dos candidaturas por cada fórmula', () => {
    const r = recontar([formula(MUJER), formula(HOMBRE)])
    expect(r.formulas).toBe(2)
    expect(r.candidaturas).toBe(4)
  })

  it('atribuye el género de la fórmula a quien la encabeza', () => {
    const r = recontar([formula(HOMBRE, MUJER), formula(MUJER)])
    expect(r.encabezan).toEqual({ Mujer: 1, Hombre: 1 })
    // Pero las cuatro personas se cuentan por su género declarado.
    expect(r.personas).toEqual({ Mujer: 3, Hombre: 1, 'No Binario': 0 })
  })

  it('saca a las personas no binarias del conteo de fórmulas, no del de candidaturas', () => {
    const r = recontar([formula(NO_BINARIO)])
    // Para paridad ocupan espacios del género masculino.
    expect(r.encabezan).toEqual({ Mujer: 0, Hombre: 1 })
    // Como personas siguen siendo no binarias, y no desaparecen.
    expect(r.personas['No Binario']).toBe(2)
  })

  it('cuenta a las personas de una fórmula mixta aunque no acredite ninguna cuota', () => {
    // El caso que motiva el panel: hombre joven con suplencia de hombre indígena.
    // Es postulable y legal, pero no acredita ni la cuota joven ni la indígena.
    const mixta = formula(JOVEN, INDIGENA)
    const r = recontar([mixta])
    const joven = r.grupos.find((g) => g.grupo === 'Joven')!
    const indigena = r.grupos.find((g) => g.grupo === 'Indígena')!

    expect(joven).toMatchObject({ formulas: 0, candidaturas: 1, sinAcreditar: 1 })
    expect(indigena).toMatchObject({ formulas: 0, candidaturas: 1, sinAcreditar: 1 })
  })

  it('no reporta nada sin acreditar cuando la fórmula es homogénea', () => {
    const r = recontar([formula(INDIGENA)])
    const indigena = r.grupos.find((g) => g.grupo === 'Indígena')!
    expect(indigena).toMatchObject({ formulas: 1, candidaturas: 2, sinAcreditar: 0 })
  })

  it('suma la persona suelta a la fórmula que sí acredita', () => {
    const r = recontar([formula(DISCAPACIDAD), formula(DISCAPACIDAD, MUJER)])
    const grupo = r.grupos.find((g) => g.grupo === 'Discapacidad')!
    // Dos personas en la fórmula acreditada, más una en la mixta.
    expect(grupo).toMatchObject({ formulas: 1, candidaturas: 3, sinAcreditar: 1 })
  })

  it('reconoce la diversidad sexual de las personas no binarias sin declararla', () => {
    const r = recontar([formula(NO_BINARIO), formula(NO_BINARIO, HOMBRE)])
    const grupo = r.grupos.find((g) => g.grupo === 'Diversidad Sexual')!
    expect(grupo).toMatchObject({ formulas: 1, candidaturas: 3, sinAcreditar: 1 })
  })

  it('en coalición total solo cuenta el convenio', () => {
    const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)
    // PRI sigla ocho distritos; PAN, siete. Nada queda fuera del convenio.
    const distritos = repartir(tablero('MMMMHHHH HHHHHHH', {}, alianza), (p) =>
      p <= 8 ? PARTIDO.PRI : PARTIDO.PAN,
    )
    const { paridad } = recuentoDe(simulacion(distritos, [], alianza))
    // El artículo 20.2 verifica la paridad exclusivamente sobre el conjunto: una
    // sola tira, sin desglose por partido.
    expect(paridad.map((f) => [f.siglas, f.total, f.minimo, f.maximo])).toEqual([
      ['Convenio', 15, 7, 15],
    ])
    expect(paridad[0].mujeres).toBe(4)
  })

  it('en coalición parcial cada integrante recupera su mínimo propio', () => {
    const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)
    // Doce distritos en convenio y tres fuera: deja de ser total.
    const distritos = repartir(tablero('MMMMHHHH HHHHHHH', {}, alianza), (p) =>
      p > 12 ? 'fuera' : p <= 6 ? PARTIDO.PRI : PARTIDO.PAN,
    )
    const { paridad } = recuentoDe(simulacion(distritos, [], alianza))
    expect(paridad.every((f) => f.minimo !== null)).toBe(true)
  })

  it('separa mayoría relativa de la Lista "A"', () => {
    const distritos = tablero('MMMHH MMMHH MMHHH')
    const estado = simulacion(distritos, [lista(PARTIDO.PAN, 'HMHMH')])
    const { mayoria, proporcional } = recuentoDe(estado)
    expect(mayoria.formulas).toBe(15)
    expect(proporcional.formulas).toBe(5)
    // No se suman: una fórmula de RP no ocupa ningún distrito.
    expect(mayoria.candidaturas).toBe(30)
    expect(proporcional.candidaturas).toBe(10)
  })

  it('cuenta las medidas compensatorias de la Lista "A" aparte de las de MR', () => {
    // El balance en pantalla pintaba una sola tabla, la de mayoría relativa, y
    // la Lista "A" se resumía en una línea sin medidas: una acción afirmativa
    // colocada en RP no aparecía en ninguna cuenta. El dato ya existía aquí.
    const enLista = formula(perfil('Mujer', { accionAfirmativa: 'Diversidad Sexual' }))
    const estado = simulacion(
      tablero('MMMHH MMMHH MMHHH'),
      [lista(PARTIDO.PAN, '.MHMH', { 1: enLista })],
    )
    const { mayoria, proporcional } = recuentoDe(estado)

    const deRP = proporcional.grupos.find((g) => g.grupo === 'Diversidad Sexual')!
    expect(deRP.formulas).toBe(1)
    expect(deRP.candidaturas).toBe(2)

    // Y no se contamina la otra: los universos no se suman.
    expect(mayoria.grupos.find((g) => g.grupo === 'Diversidad Sexual')!.formulas).toBe(0)
  })

  it('separa la juventud de las acciones afirmativas en cada principio', () => {
    // El artículo 54.1 pide la fórmula joven en mayoría relativa y el 55.1 una
    // acción afirmativa entre los tres primeros de la Lista "A". Una tabla
    // sumada daría un total que no satisface a ninguno de los dos.
    const joven = formula(perfil('Mujer', { esJoven: true }))
    const estado = simulacion(
      tablero('MMMHH MMMHH MMHHH', { 1: joven }),
      [lista(PARTIDO.PAN, 'MHMHM')],
    )
    const { mayoria, proporcional } = recuentoDe(estado)

    expect(mayoria.grupos.find((g) => g.grupo === 'Joven')!.formulas).toBe(1)
    expect(proporcional.grupos.find((g) => g.grupo === 'Joven')!.formulas).toBe(0)
  })

  it('cuenta una vez por partido las fórmulas de un distrito fuera del convenio', () => {
    const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)
    const base = repartir(tablero('...............', {}, alianza), (p) =>
      p > 13 ? 'fuera' : PARTIDO.PRI,
    )
    const distritos = base.map((d) =>
      d.postulacion.modo === 'fuera'
        ? {
            ...d,
            postulacion: {
              modo: 'fuera' as const,
              formulas: { [PARTIDO.PRI]: formula(MUJER), [PARTIDO.PAN]: formula(HOMBRE) },
            },
          }
        : d,
    )
    // Dos distritos huérfanos con dos partidos postulando en cada uno.
    expect(recuentoDe(simulacion(distritos, [], alianza)).mayoria.formulas).toBe(4)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Criterios de interpretación
// ─────────────────────────────────────────────────────────────────────────────

describe('criterios de interpretación', () => {
  const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)

  /** El ámbito individual de PAN con `cuantos` distritos fuera del convenio. */
  function tableroDe(
    cuantos: number,
    formulas: Record<number, TokenFormula> = {},
    criterios: Criterios = CRITERIOS_LEY,
  ): Ambito {
    const primero = 15 - cuantos + 1
    const base = repartir(tablero('...............', {}, alianza), (p) =>
      p >= primero ? 'fuera' : PARTIDO.PRI,
    )
    const orden = ambitosDe(simulacion(base, [], alianza)).find(
      (a) => a.etiqueta === 'PAN: postulaciones en lo individual',
    )!
    const idPorPosicion = new Map(
      orden.distritos.map((d) => [d.posicion_rentabilidad, d.id_distrito]),
    )
    const distritos = base.map((d) => {
      if (d.postulacion.modo !== 'fuera') return d
      const posicion = [...idPorPosicion.entries()].find(([, id]) => id === d.id_distrito)?.[0]
      const formula = posicion ? formulas[posicion] : undefined
      return formula
        ? { ...d, postulacion: { modo: 'fuera' as const, formulas: { [PARTIDO.PAN]: formula } } }
        : d
    })
    return ambitosDe(simulacion(distritos, [], alianza), criterios).find(
      (a) => a.etiqueta === 'PAN: postulaciones en lo individual',
    )!
  }

  it('sin criterios explícitos corre la lectura de la ley', () => {
    const ambito = ambitoDe(tablero('MMMHH MMMHH MHHHH'))
    expect(paridadGeneral(ambito)).toEqual(paridadGeneral(ambito, CRITERIOS_LEY))
    expect(criteriosFueraDeLey(CRITERIOS_LEY)).toEqual([])
  })

  describe('universo de la paridad global (artículo 20.2)', () => {
    // Ocho distritos ocupados —cuatro y cuatro— y siete vacíos.
    const aMedias = ambitoDe(tablero('MMMMHHHH .......'))

    it('sobre el ámbito completo mide contra los quince', () => {
      const r = paridadGeneral(aMedias, { ...CRITERIOS_LEY, denominadorParidad: 'ambito' })
      expect(r.cumple).toBe(false)
      expect(r.mensaje).toContain('mínimo de 7')
    })

    it('sobre lo registrado mide contra las ocho colocadas', () => {
      const r = paridadGeneral(aMedias, { ...CRITERIOS_LEY, denominadorParidad: 'registradas' })
      expect(r.cumple).toBe(true)
      expect(r.mensaje).toContain('4 de 8')
      expect(r.mensaje).toContain('no sobre los 15 distritos')
    })

    it('sobre lo registrado y con el 7 u 8, ningún género supera al otro por más de una', () => {
      const criterios = {
        ...CRITERIOS_LEY,
        denominadorParidad: 'registradas',
        margenParidad: 'acotado',
      } as const
      // Tres y cuatro, en cualquier sentido: el universo impar deja libre la sobrante.
      expect(paridadGeneral(ambitoDe(tablero('MMMHHHH ........')), criterios).cumple).toBe(true)
      expect(paridadGeneral(ambitoDe(tablero('MMMMHHH ........')), criterios).cumple).toBe(true)
      // Dos y cinco: no alcanza.
      expect(paridadGeneral(ambitoDe(tablero('MMHHHHH ........')), criterios).cumple).toBe(false)
    })

    it('sobre lo registrado y con el 7 u 8, más hombres reparan un exceso de mujeres', () => {
      // Cinco mujeres y dos hombres exceden el máximo de cuatro sobre siete, pero
      // caben hombres en los huecos: es por completar, no por sustituir.
      const criterios = {
        ...CRITERIOS_LEY,
        denominadorParidad: 'registradas',
        margenParidad: 'acotado',
      } as const
      const r = paridadGeneral(ambitoDe(tablero('MMMMMHH ........')), criterios)
      expect(r.cumple).toBe(false)
      expect(r.gravedad).toBe('por-completar')
    })

    it('sobre lo registrado, las mujeres no pueden ser menos', () => {
      const criterios = { ...CRITERIOS_LEY, denominadorParidad: 'registradas' } as const
      expect(paridadGeneral(ambitoDe(tablero('MMMHHHH ........')), criterios).cumple).toBe(false)
      expect(paridadGeneral(ambitoDe(tablero('MMMMHHH ........')), criterios).cumple).toBe(true)
    })

    it('el balance usa el mismo universo que el dictamen', () => {
      const estado = simulacion(tablero('MMMMHHHH .......'))
      const porAmbito = recuentoDe(estado, CRITERIOS_LEY).paridad[0]
      const porRegistro = recuentoDe(estado, {
        ...CRITERIOS_LEY,
        denominadorParidad: 'registradas',
      }).paridad[0]
      expect(porAmbito.minimo).toBe(7)
      expect(porRegistro.minimo).toBe(4)
    })
  })

  describe('requisito imposible por geometría (artículos 27.1.V, 28.2 y 28.5)', () => {
    // Cinco distritos: bloques 2-2-1. El único impar es el bajo, y su único
    // distrito está prohibido a las mujeres. Once tenía el mismo choque hasta
    // que su prohibición pasó a cerrar una sola posición; ver
    // `posicionesBlindadas`.
    const IMPOSIBLES = [5]

    it('la lectura de la ley lo reporta y explica que no hay acomodo', () => {
      for (const cuantos of IMPOSIBLES) {
        const r = mayoriaBloqueImpar(tableroDe(cuantos), CRITERIOS_LEY)
        expect(r.cumple, `${cuantos} distritos`).toBe(false)
        expect(r.mensaje).toContain('Ningún acomodo lo satisface')
      }
    })

    it('la lectura del 27.1.V lo tiene por no exigible, sin callarlo', () => {
      for (const cuantos of IMPOSIBLES) {
        const r = mayoriaBloqueImpar(tableroDe(cuantos), {
          ...CRITERIOS_LEY,
          aritmeticaImposible: 'inaplicable',
        })
        expect(r.cumple, `${cuantos} distritos`).toBe(true)
        expect(r.mensaje).toContain('No aplicable')
        expect(r.mensaje).toContain('artículo 27, numeral 1, punto V')
      }
    })

    it('no toca los ámbitos donde el requisito sí cabe', () => {
      // Nueve distritos: bloques 3-3-3, los tres impares. El 28.4 pide dos con
      // mayoría, y los bloques alto y medio pueden darla.
      for (const criterios of [CRITERIOS_LEY, { ...CRITERIOS_LEY, aritmeticaImposible: 'inaplicable' as const }]) {
        const r = mayoriaBloqueImpar(tableroDe(9), criterios)
        expect(r.cumple).toBe(false)
        expect(r.mensaje).not.toContain('No aplicable')
      }
    })
  })

  describe('blindaje proporcional (artículos 27.1.V y 28.2)', () => {
    const PROPORCIONAL: Criterios = {
      ...CRITERIOS_LEY,
      aritmeticaImposible: 'blindajeProporcional',
    }

    it('abre la posición que hacía falta en los ámbitos sin solución', () => {
      // Los tres tamaños donde la lectura literal no admite ninguna
      // composición. Bajo la proporcional cada uno recupera una posición.
      // Once no está: su prohibición ya cierra una sola, así que las dos
      // lecturas coinciden y se comprueba en el caso de abajo.
      for (const [cuantos, cerradas] of [
        [5, 0],
        [7, 1],
        [8, 1],
      ]) {
        const literal = tableroDe(cuantos).distritos.filter((d) => d.esBlindada)
        const graduado = tableroDe(cuantos, {}, PROPORCIONAL).distritos.filter(
          (d) => d.esBlindada,
        )
        expect(graduado, `${cuantos} distritos`).toHaveLength(cerradas)
        expect(literal.length, `${cuantos} distritos`).toBeGreaterThan(cerradas)
      }
    })

    it('no toca los ámbitos que ya tenían solución', () => {
      for (const cuantos of [3, 4, 6, 9, 10, 11, 12, 15]) {
        const literal = tableroDe(cuantos).distritos.filter((d) => d.esBlindada)
        const graduado = tableroDe(cuantos, {}, PROPORCIONAL).distritos.filter(
          (d) => d.esBlindada,
        )
        expect(
          graduado.map((d) => d.posicion_rentabilidad),
          `${cuantos} distritos`,
        ).toEqual(literal.map((d) => d.posicion_rentabilidad))
      }
    })

    it('deshace el choque que el criterio anterior solo podía dispensar', () => {
      // Es la diferencia entre las dos lecturas del mismo punto V: `inaplicable`
      // perdona la regla del 28.5, y ésta evita que llegue a colisionar. En los
      // dos casos el ámbito deja de estar condenado, pero solo aquí la mayoría
      // femenina del bloque bajo sigue siendo exigible.
      for (const cuantos of [5]) {
        const r = mayoriaBloqueImpar(tableroDe(cuantos, {}, PROPORCIONAL), PROPORCIONAL)
        expect(r.cumple, `${cuantos} distritos`).toBe(false)
        expect(r.mensaje, `${cuantos} distritos`).not.toContain('No aplicable')
        expect(r.mensaje, `${cuantos} distritos`).not.toContain('Ningún acomodo lo satisface')
      }
    })

    it('el reparto sugerido deja de declarar requisitos irresolubles', () => {
      // Bajo la ley, los tres tamaños sin salida declaran lo que no pueden
      // satisfacer. Once ya no está entre ellos.
      for (const cuantos of [5, 7, 8]) {
        expect(
          repartoNecesario(tableroDe(cuantos)).irresolubles,
          `${cuantos} distritos bajo la ley`,
        ).not.toEqual([])
      }
      for (const cuantos of [5, 7, 8, 11]) {
        const reparto = repartoNecesario(tableroDe(cuantos, {}, PROPORCIONAL))
        expect(reparto.irresolubles, `${cuantos} distritos graduados`).toEqual([])
        // Y llega al piso de verdad, no por ensanchamiento del rango.
        const mujeres = [...reparto.porDistrito.values()].filter((g) => g === 'Mujer').length
        expect(mujeres, `${cuantos} distritos graduados`).toBeGreaterThanOrEqual(
          Math.ceil(cuantos / 2),
        )
      }
    })

    it('el rebote del arrastre respeta la posición que se abrió', () => {
      // La puerta del artículo 28.2 en `token.ts` lee `esBlindada`, así que una
      // lectura que abre la posición tiene que abrir también el arrastre. Si no,
      // el dictamen daría por válido un tablero que el tablero no deja construir.
      const enCinco = (criterios: Criterios) =>
        tableroDe(5, {}, criterios).distritos.find((d) => d.posicion_rentabilidad === 5)!
      const mujer = formula(perfil('Mujer'), perfil('Mujer'))
      expect(admiteEnDistrito(mujer, enCinco(CRITERIOS_LEY), CRITERIOS_LEY)).not.toBeNull()
      expect(admiteEnDistrito(mujer, enCinco(PROPORCIONAL), PROPORCIONAL)).toBeNull()
    })

    it('no dice que el bloque Baja esté vacío cuando solo se graduó a cero', () => {
      // Con cinco distritos el bloque Baja tiene uno y la prohibición se reduce
      // a ninguna posición. El mensaje anterior afirmaba que el bloque estaba
      // vacío, que es falso y además invita a colocar ahí sin reparo.
      const r = blindajeBaja(tableroDe(5, {}, PROPORCIONAL), PROPORCIONAL)
      expect(r.cumple).toBe(true)
      expect(r.mensaje).not.toContain('está vacío')
      expect(r.mensaje).toContain('artículo 27, numeral 1, punto V')
    })
  })

  it('señala qué criterios quedaron fuera de la ley', () => {
    expect(criteriosFueraDeLey({ ...CRITERIOS_LEY, denominadorParidad: 'registradas' })).toEqual([
      'denominadorParidad',
    ])
    expect(
      criteriosFueraDeLey({
        denominadorParidad: 'registradas',
        margenParidad: 'acotado',
        aritmeticaImposible: 'blindajeProporcional',
        alcanceMenorVotacion: 'propietaria',
      }),
    ).toHaveLength(4)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Exención de bloques (artículos 23.2 y 29.2)
// ─────────────────────────────────────────────────────────────────────────────

describe('ámbitos sin bloques de competitividad', () => {
  const pesd = ambitoDe(tablero('...............', {}, individual(PARTIDO.PESD)), individual(PARTIDO.PESD))
  const pan = ambitoDe(tablero('...............'))

  it('el partido local no lleva bloques y el nacional sí', () => {
    expect(pesd.conBloques).toBe(false)
    expect(pan.conBloques).toBe(true)
  })

  it('sus distritos van en orden ascendente, sin bloque ni porcentaje', () => {
    expect(pesd.distritos.map((d) => d.id_distrito)).toEqual(
      Array.from({ length: 15 }, (_, i) => i + 1),
    )
    expect(pesd.distritos.every((d) => d.bloque === null)).toBe(true)
    expect(pesd.distritos.every((d) => d.porcentaje === null)).toBe(true)
  })

  it('ninguna posición queda cerrada por el artículo 28.2', () => {
    // La prohibición vive en el capítulo de los bloques. Sin bloques no tiene
    // dónde operar, y el rebote del arrastre tiene que abrir esas casillas.
    expect(pesd.distritos.some((d) => d.esBlindada)).toBe(false)
    const mujer = formula(perfil('Mujer'), perfil('Mujer'))
    const ultimo = pesd.distritos[14]
    expect(admiteEnDistrito(mujer, ultimo, CRITERIOS_LEY)).toBeNull()
  })

  it('el dictamen cambia cuatro reglas de bloque por una que lo explica', () => {
    const reglas = (ambito: Ambito) => evaluarMR(ambito, CRITERIOS_LEY).map((r) => r.regla)
    expect(reglas(pan)).toEqual(
      expect.arrayContaining([
        'Paridad del bloque Alta',
        'Bloque encabezado por fórmula integrada por mujeres',
        'Prohibición en distritos de menor porcentaje de votación',
      ]),
    )
    expect(reglas(pesd)).toEqual([
      'Bloques de competitividad',
      'Medida compensatoria de personas jóvenes',
      'Medida compensatoria de personas indígenas',
    ])
    const exencion = regla(evaluarMR(pesd, CRITERIOS_LEY), 'Bloques de competitividad')
    expect(exencion.cumple).toBe(true)
    expect(exencion.mensaje).toContain('PESD')
    expect(exencion.fundamento_legal).toContain('23')
  })

  it('el reparto sugerido llega al piso sin declarar nada irresoluble', () => {
    // Propone el mínimo que exige la norma, no el que permite: siete y ocho.
    const propuesta = repartoNecesario(pesd)
    expect(propuesta.irresolubles).toEqual([])
    expect(propuesta.faltan.Mujer).toBe(7)
    expect(propuesta.faltan.Hombre).toBe(8)
  })

  it('sin bloques y con el 7 u 8, el reparto anuncia el exceso de mujeres ya colocado', () => {
    // Nueve mujeres en un tablero sin bloques: ningún hombre que se agregue las
    // devuelve al margen, y el reparto lo dice en lugar de callarlo.
    const solo = individual(PARTIDO.PESD)
    const conExceso = ambitoDe(tablero('MMMMM MMMM. .....', {}, solo), solo)
    const acotado = { ...CRITERIOS_LEY, margenParidad: 'acotado' } as const
    expect(repartoNecesario(conExceso, acotado).irresolubles).toEqual(['Paridad general de MR'])
  })

  it('una alianza conserva los bloques aunque incluya a un partido local', () => {
    // El artículo 23.2 exime a los partidos, y una coalición no es ninguno de
    // los tres supuestos que enumera. La suma ignora el nulo del local.
    const alianza = coalicion(PARTIDO.PAN, PARTIDO.PESD)
    const convenio = ambitoDe(tablero('...............', {}, alianza), alianza)
    expect(convenio.conBloques).toBe(true)
    expect(convenio.distritos.every((d) => d.porcentaje !== null)).toBe(true)
  })

  it('una alianza de dos locales no tiene con qué ordenar', () => {
    const alianza = coalicion(PARTIDO.PESD, PARTIDO.PV)
    const convenio = ambitoDe(tablero('...............', {}, alianza), alianza)
    expect(convenio.conBloques).toBe(false)
    const exencion = regla(evaluarMR(convenio, CRITERIOS_LEY), 'Bloques de competitividad')
    expect(exencion.mensaje).toContain('Ningún integrante de este ámbito compitió')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Postulación parcial (artículo 27)
// ─────────────────────────────────────────────────────────────────────────────

describe('postulación parcial', () => {
  /** Retira del ámbito los distritos que ocupan esas posiciones del ranking. */
  function sinPostularEn(distritos: DistritoActivo[], posiciones: number[]): DistritoActivo[] {
    return distritos.map((d) =>
      posiciones.includes(d.posicion_rentabilidad)
        ? { ...d, postulacion: { modo: 'sin-postular' as const } }
        : d,
    )
  }

  const RETIRADOS = [3, 7, 11, 15]
  const parcial = () => ambitoDe(sinPostularEn(tablero('...............'), RETIRADOS))

  it('deja fuera del ámbito los distritos donde no se postula', () => {
    expect(parcial().distritos).toHaveLength(11)
  })

  it('renumera de uno en uno, sin heredar la posición del tablero de quince', () => {
    // Artículo 27.1: los distritos donde se vaya a postular se ordenan de mayor
    // a menor por porcentaje. No conservan el lugar que tenían entre los quince.
    expect(parcial().distritos.map((d) => d.posicion_rentabilidad)).toEqual(
      Array.from({ length: 11 }, (_, i) => i + 1),
    )
  })

  it('conserva el orden relativo: retirar no reordena, solo renumera', () => {
    const completo = ambitoDe(tablero('...............'))
    const esperados = completo.distritos
      .filter((d) => !RETIRADOS.includes(d.posicion_rentabilidad))
      .map((d) => d.id_distrito)
    expect(parcial().distritos.map((d) => d.id_distrito)).toEqual(esperados)
  })

  it('reparte los once en tres bloques, con el excedente en los primeros', () => {
    // Artículo 27.1: tres bloques de número igual y, si no se puede, los
    // primeros llevan uno más, sin que la diferencia pase de un distrito.
    const cuenta = (bloque: string) =>
      parcial().distritos.filter((d) => d.bloque === bloque).length
    expect([cuenta('Alta'), cuenta('Media'), cuenta('Baja')]).toEqual([4, 4, 3])
  })

  it('mueve la prohibición del 28.2 a las nuevas posiciones de menor votación', () => {
    // Once cierra solo la última, por el acuerdo del Consejo General que hace
    // postulable el mínimo para acceder a RP. Ver `posicionesBlindadas`.
    expect(parcial().distritos.filter((d) => d.esBlindada).map((d) => d.posicion_rentabilidad))
      .toEqual([11])
  })

  it('mide las demás reglas sobre el ámbito reducido', () => {
    // El mínimo de la paridad general baja de 8 a 6, y la medida de personas
    // jóvenes sigue exigiendo una.
    const registro = ambitosDe(
      simulacion(sinPostularEn(tablero('...............'), RETIRADOS)),
    ).find((a) => a.tipo === 'consolidado')!
    expect(registro.distritos).toHaveLength(11)
    expect(paridadGeneral(registro).mensaje).toContain('mínimo de 6')
    expect(minimoJovenes({ ...parcial(), fuera: true })).toBe(1)
  })

  it('un ámbito sin ningún distrito retirado se comporta como antes', () => {
    const ambito = ambitoDe(tablero('...............'))
    expect(ambito.distritos).toHaveLength(15)
    expect(ambito.distritos.filter((d) => d.esBlindada).map((d) => d.posicion_rentabilidad))
      .toEqual([14, 15])
  })
})

describe('rangoDeBloque', () => {
  it('parte los quince en los tercios de siempre', () => {
    expect(rangoDeBloque('Alta', 15)).toEqual([1, 5])
    expect(rangoDeBloque('Media', 15)).toEqual([6, 10])
    expect(rangoDeBloque('Baja', 15)).toEqual([11, 15])
  })

  it('sigue al reparto parcial del artículo 27', () => {
    // Once van 4-4-3: el bloque Bajo empieza en la novena posición, no en la
    // undécima. Es lo que nadie debería tener que contar a mano.
    expect(rangoDeBloque('Alta', 11)).toEqual([1, 4])
    expect(rangoDeBloque('Media', 11)).toEqual([5, 8])
    expect(rangoDeBloque('Baja', 11)).toEqual([9, 11])
  })

  it('no inventa rango para un bloque vacío', () => {
    // Con dos distritos el reparto es 1-1-0 y el bloque Bajo no existe.
    expect(rangoDeBloque('Baja', 2)).toBeNull()
    expect(rangoDeBloque('Alta', 2)).toEqual([1, 1])
  })

  it('cubre el ámbito entero y sin solaparse, en los quince tamaños', () => {
    for (let total = 1; total <= TOTAL_DISTRITOS; total += 1) {
      const posiciones = (['Alta', 'Media', 'Baja'] as const)
        .map((bloque) => rangoDeBloque(bloque, total))
        .filter((r): r is [number, number] => r !== null)
        .flatMap(([desde, hasta]) =>
          Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i),
        )
      expect(posiciones).toEqual(Array.from({ length: total }, (_, i) => i + 1))
    }
  })
})

// ─── El reparto que propone el llenado rápido ───────────────────────────────

/** Retira de la postulación las posiciones indicadas, como hace el artículo 27. */
function retirar(distritos: DistritoActivo[], posiciones: number[]): DistritoActivo[] {
  return distritos.map((d) =>
    posiciones.includes(d.posicion_rentabilidad)
      ? { ...d, postulacion: { modo: 'sin-postular' as const } }
      : d,
  )
}

/** Un tablero vacío de `n` distritos, el que deja el artículo 27 al retirar el resto. */
function tableroParcial(n: number): DistritoActivo[] {
  const sobran = Array.from({ length: TOTAL_DISTRITOS - n }, (_, i) => TOTAL_DISTRITOS - i)
  return retirar(tablero('...............'), sobran)
}

/** Coloca el reparto propuesto, con la fórmula joven que pida. */
function aplicar(distritos: DistritoActivo[], reparto: Reparto): DistritoActivo[] {
  let falta = reparto.faltaJoven
  return distritos.map((d) => {
    const genero = reparto.porDistrito.get(d.id_distrito)
    if (!genero || d.postulacion.modo !== 'convenio' || d.postulacion.formula) return d
    const joven = falta
    falta = false
    return {
      ...d,
      postulacion: { ...d.postulacion, formula: formula(perfil(genero, { esJoven: joven })) },
    }
  })
}

function incumplidas(distritos: DistritoActivo[]): string[] {
  return ambitosDe(simulacion(distritos))
    .flatMap((a) => evaluarMR(a))
    .filter((r) => !r.cumple)
    .map((r) => r.regla)
}

describe('repartoNecesario', () => {
  it('propone un tablero de quince que no incumple ninguna regla', () => {
    const vacio = tablero('...............')
    const reparto = repartoNecesario(ambitoDe(vacio))

    expect(reparto.porDistrito.size).toBe(15)
    expect(incumplidas(aplicar(vacio, reparto))).toEqual([])
  })

  it('propone lo mínimo que la norma exige, no lo máximo que permite', () => {
    const reparto = repartoNecesario(ambitoDe(tablero('...............')))

    // Siete es el piso para quince distritos; el reparto no lo rebasa.
    expect(reparto.faltan).toEqual({ Mujer: 7, Hombre: 8 })
  })

  it('respeta lo ya colocado y solo propone para los distritos vacíos', () => {
    const medio = tablero('HHH.. ..... .....')
    const reparto = repartoNecesario(ambitoDe(medio))

    expect(reparto.porDistrito.size).toBe(12)
    for (const d of medio.slice(0, 3)) {
      expect(reparto.porDistrito.has(d.id_distrito)).toBe(false)
    }
    // Los tres hombres del bloque alto no se mueven, así que las mujeres que
    // faltan tienen que salir de los otros dos bloques.
    expect(incumplidas(aplicar(medio, reparto))).toEqual([])
  })

  it('nunca propone mujer en una posición que el 28.2 cerró', () => {
    const vacio = tablero('...............')
    const ambito = ambitoDe(vacio)
    const reparto = repartoNecesario(ambito)

    for (const distrito of ambito.distritos) {
      if (!distrito.esBlindada) continue
      expect(reparto.porDistrito.get(distrito.id_distrito)).toBe('Hombre')
    }
  })

  it('pide una fórmula joven, y deja de pedirla cuando ya hay una', () => {
    expect(repartoNecesario(ambitoDe(tablero('...............'))).faltaJoven).toBe(true)

    const conJoven = tablero('M..............', {
      1: formula(perfil('Mujer', { esJoven: true })),
    })
    expect(repartoNecesario(ambitoDe(conJoven)).faltaJoven).toBe(false)
  })

  it('en un tablero de siete dice qué no pudo resolver, y aun así propone', () => {
    // El bloque bajo son dos distritos y el 28.2 cierra los dos, de modo que no
    // cabe la mujer que su propio tope exige. Ningún acomodo lo resuelve.
    const siete = retirar(tablero('...............'), [2, 4, 6, 8, 10, 12, 14, 15])
    const reparto = repartoNecesario(ambitoDe(siete))

    expect(reparto.porDistrito.size).toBe(7)
    expect(reparto.irresolubles.length).toBeGreaterThan(0)
    // Se coloca el reparto más cercano: reporta, no se planta.
    expect(reparto.faltan.Mujer + reparto.faltan.Hombre).toBe(7)
  })

  it('un tablero de once sí tiene acomodo, y el reparto lo encuentra', () => {
    // Es el tamaño del umbral de representación proporcional, y su prohibición
    // cierra una sola posición por acuerdo del Consejo General. Con eso el
    // reparto 2-2-2 satisface a la vez el margen del 23.1, la mayoría del 28.5 y
    // la paridad de los tres bloques. Son seis: el techo del margen, porque los
    // bloques no admiten menos.
    const once = retirar(tablero('...............'), [3, 8, 13, 15])
    const reparto = repartoNecesario(ambitoDe(once))

    expect(reparto.irresolubles).toEqual([])
    expect(reparto.faltan.Mujer).toBe(6)
    expect(incumplidas(aplicar(once, reparto))).toEqual([])
  })

  // Los cuatro tamaños en que la prohibición del 28.2 aprieta. En 5 deja sin
  // mayoría al bloque bajo; en 7 y 8 lo cierra entero, y el bloque se queda sin
  // sitio para la mujer que su propio tope le exige. Once se incluye porque
  // apretaba igual hasta que su prohibición pasó a cerrar una sola posición:
  // las mismas comprobaciones deben seguir valiendo ahora que sí tiene salida.
  const APRETADOS = [5, 7, 8, 11]

  /** Las reglas de género que el reparto debería saber anticipar. */
  const DE_GENERO = [
    'Paridad general de MR',
    'Paridad del bloque Alta',
    'Paridad del bloque Media',
    'Paridad del bloque Baja',
    'Mayoría de fórmulas encabezadas por mujeres en bloques impares',
  ]

  it.each(APRETADOS)('en un tablero de %i propone tantas mujeres como pueda colocar', (n) => {
    const ambito = ambitoDe(tableroParcial(n))
    const reparto = repartoNecesario(ambito)

    // Nada se descarta por el camino: lo propuesto cabe distrito a distrito.
    expect(reparto.porDistrito.size).toBe(n)
    expect(reparto.faltan.Mujer + reparto.faltan.Hombre).toBe(n)
    for (const distrito of ambito.distritos) {
      if (!distrito.esBlindada) continue
      expect(reparto.porDistrito.get(distrito.id_distrito)).toBe('Hombre')
    }
  })

  it.each(APRETADOS)('en un tablero de %i alcanza el piso del 23.1 o dice que no puede', (n) => {
    const reparto = repartoNecesario(ambitoDe(tableroParcial(n)))

    if (reparto.faltan.Mujer < minimoMujeres(n)) {
      expect(reparto.irresolubles).toContain('Paridad general de MR')
    }
  })

  it.each(APRETADOS)('en un tablero de %i no deja incumplimientos sin anunciar', (n) => {
    // El contrato del llenado rápido: lo que el dictamen vaya a reprochar
    // después tiene que estar dicho antes, no aparecer por sorpresa.
    const distritos = tableroParcial(n)
    const reparto = repartoNecesario(ambitoDe(distritos))
    const sorpresas = incumplidas(aplicar(distritos, reparto)).filter(
      (regla) => DE_GENERO.includes(regla) && !reparto.irresolubles.includes(regla),
    )

    expect(sorpresas).toEqual([])
  })

  it('en 7 y 8 distritos nombra el bloque que el 28.2 dejó sin acomodo', () => {
    // El bloque bajo son dos distritos y los dos están cerrados, así que no cabe
    // ninguna mujer donde su tope de género exige una. Antes el rango se
    // ensanchaba y el reparto se declaraba resuelto con una mujer de menos.
    for (const n of [7, 8]) {
      const reparto = repartoNecesario(ambitoDe(tableroParcial(n)))
      expect(reparto.irresolubles).toContain('Paridad del bloque Baja')
    }

    // En ocho el resto sí se acomoda: dos mujeres por bloque impar bastan para
    // el piso de cuatro, de modo que la única imposible es la del bloque bajo.
    const ocho = repartoNecesario(ambitoDe(tableroParcial(8)))
    expect(ocho.faltan.Mujer).toBe(minimoMujeres(8))
    expect(ocho.irresolubles).toEqual(['Paridad del bloque Baja'])
  })

  it('no sacrifica la paridad de un bloque que sí tenía acomodo para llegar al piso', () => {
    // En cinco el techo material del ámbito son dos mujeres, y el piso pide
    // tres. Llegar a tres obligaría a meter dos en un bloque de dos, cuyo tope
    // es una: sería cambiar un incumplimiento por otro, y en el bloque más
    // rentable.
    const reparto = repartoNecesario(ambitoDe(tableroParcial(5)))

    expect(reparto.faltan.Mujer).toBe(2)
    expect(reparto.irresolubles).toContain('Paridad general de MR')
    expect(reparto.irresolubles).not.toContain('Paridad del bloque Alta')
  })

  it('cuadra el conteo por género con la propuesta distrito a distrito', () => {
    const reparto = repartoNecesario(ambitoDe(tablero('..M..H.........')))
    const contadas = { Mujer: 0, Hombre: 0 }
    for (const genero of reparto.porDistrito.values()) contadas[genero] += 1

    expect(contadas).toEqual(reparto.faltan)
  })
})

// ─── No postular fuera del convenio (artículo 27) ───────────────────────────

/** Un integrante declina contender en unos distritos que el convenio no abarca. */
function declinar(
  distritos: DistritoActivo[],
  partido: IdPartido,
  posiciones: number[],
): DistritoActivo[] {
  return distritos.map((d) => {
    if (!posiciones.includes(d.posicion_rentabilidad)) return d
    if (d.postulacion.modo !== 'fuera') throw new Error('Ese distrito no está fuera del convenio')
    return {
      ...d,
      postulacion: {
        modo: 'fuera',
        formulas: { ...d.postulacion.formulas, [partido]: 'sin-postular' as const },
      },
    }
  })
}

/** Coalición parcial PAN-PRI: doce distritos en el convenio y tres fuera. */
function parcial(): { alianza: Postulante; distritos: DistritoActivo[] } {
  const alianza = coalicion(PARTIDO.PRI, PARTIDO.PAN)
  return {
    alianza,
    distritos: repartir(tablero('MHHHHHHH MMMMMMM', {}, alianza), (p) =>
      p > 12 ? 'fuera' : p <= 6 ? PARTIDO.PRI : PARTIDO.PAN,
    ),
  }
}

function tableroDe(distritos: DistritoActivo[], alianza: Postulante, partido: IdPartido): Ambito {
  const encontrado = ambitosDe(simulacion(distritos, [], alianza)).find(
    (a) => a.tipo === 'tablero' && a.fuera && a.partido === partido,
  )
  if (!encontrado) throw new Error(`${siglasDe(partido)} no tiene tablero individual`)
  return encontrado
}

describe('no postular fuera del convenio', () => {
  it('saca el distrito del tablero del integrante que declina', () => {
    const { alianza, distritos } = parcial()
    expect(tableroDe(distritos, alianza, PARTIDO.PRI).distritos).toHaveLength(3)

    const sinUno = declinar(distritos, PARTIDO.PRI, [14])
    expect(tableroDe(sinUno, alianza, PARTIDO.PRI).distritos).toHaveLength(2)
  })

  it('no toca al aliado, que sigue postulando ahí', () => {
    const { alianza, distritos } = parcial()
    const sinUno = declinar(distritos, PARTIDO.PRI, [14])
    const delPAN = tableroDe(sinUno, alianza, PARTIDO.PAN)

    expect(delPAN.distritos).toHaveLength(3)
    expect(declinaPostular(sinUno[13].postulacion, PARTIDO.PAN)).toBe(false)
  })

  it('rehace los bloques con los distritos que quedan, no con los de antes', () => {
    // Artículo 27.1.1: el orden se integra con aquellos en los que sí se postula.
    const { alianza, distritos } = parcial()
    const sinUno = declinar(distritos, PARTIDO.PRI, [14])
    const propio = tableroDe(sinUno, alianza, PARTIDO.PRI)

    expect(propio.distritos.map((d) => d.posicion_rentabilidad)).toEqual([1, 2])
    expect(propio.distritos.map((d) => d.bloque)).toEqual(['Alta', 'Media'])
  })

  it('deja de contarlo en la paridad global del partido', () => {
    const { alianza, distritos } = parcial()
    const consolidado = (ds: DistritoActivo[]) =>
      ambitosDe(simulacion(ds, [], alianza)).find(
        (a) => a.tipo === 'consolidado' && a.partido === PARTIDO.PRI,
      )!

    // Doce del convenio más los tres de fuera; al declinar dos, trece.
    expect(consolidado(distritos).distritos).toHaveLength(15)
    expect(consolidado(declinar(distritos, PARTIDO.PRI, [13, 14])).distritos).toHaveLength(13)
  })

  it('el convenio no se entera: sigue abarcando los mismos doce', () => {
    const { alianza, distritos } = parcial()
    const sinDos = declinar(distritos, PARTIDO.PRI, [13, 14])
    const convenio = ambitosDe(simulacion(sinDos, [], alianza)).find(
      (a) => a.tipo === 'tablero' && !a.fuera,
    )!

    expect(convenio.distritos).toHaveLength(12)
  })

  it('la negativa no se confunde con una fórmula', () => {
    const { distritos } = parcial()
    const sinUno = declinar(distritos, PARTIDO.PRI, [14])
    const conFormula = formulasEnDistrito(distritos[13].postulacion)

    expect(formulasEnDistrito(sinUno[13].postulacion)).toEqual(conFormula)
    expect(formulasEnDistrito(sinUno[13].postulacion).every((f) => 'propietario' in f)).toBe(true)
  })
})
