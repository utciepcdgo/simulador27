import { describe, expect, it } from 'vitest'
import { DISTRITOS } from '../domain/catalogo'
import { abreviaturaDe, tieneAbreviatura } from './municipios'

describe('abreviaturas de municipio', () => {
  it('cubre la cabecera de los quince distritos', () => {
    // La llave es el nombre con acentos tal como lo trae el catálogo. Si alguien
    // escribe «Gomez Palacio», el tablero mostraría el nombre completo sin avisar.
    const sinAbreviatura = DISTRITOS.map((d) => d.cabecera).filter((c) => !tieneAbreviatura(c))
    expect(sinAbreviatura).toEqual([])
  })

  it('devuelve tres letras para las cabeceras y el nombre para lo desconocido', () => {
    expect(abreviaturaDe('Gómez Palacio')).toBe('GZP')
    expect(abreviaturaDe('Santiago Papasquiaro')).toBe('SGO')
    expect(abreviaturaDe('Otro lugar')).toBe('Otro lugar')
  })
})
