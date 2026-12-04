/**
 * Abreviaturas de los 39 municipios de Durango, de tres letras.
 *
 * Son de presentación: el tablero de la Fase 2 las muestra en lugar de la
 * cabecera para ganar ancho, y el nombre completo queda en el tooltip. No
 * identifican nada en el motor —el distrito se identifica por su número—, por
 * eso viven aquí y no en `domain/catalogo`, que además se genera.
 *
 * Tepehuanes lleva `TOP` y Topia `TEP`, como vienen en la lista de origen.
 * Ninguno de los dos es cabecera de distrito, así que hoy no aparecen en
 * pantalla.
 */
const ABREVIATURA: Record<string, string> = {
  Canatlán: 'CAN',
  Canelas: 'CNS',
  'Coneto de Comonfort': 'COC',
  Cuencamé: 'CME',
  Durango: 'DGO',
  'General Simón Bolívar': 'SIM',
  'Gómez Palacio': 'GZP',
  'Guadalupe Victoria': 'GVC',
  Guanaceví: 'GVI',
  Hidalgo: 'HGO',
  Indé: 'IND',
  Lerdo: 'LDO',
  Mapimí: 'MPI',
  Mezquital: 'MEZ',
  Nazas: 'NAZ',
  'Nombre de Dios': 'NOM',
  'Nuevo Ideal': 'NVO',
  Ocampo: 'OCA',
  'El Oro': 'ORO',
  Otáez: 'OTA',
  'Pánuco de Coronado': 'PCO',
  'Peñón Blanco': 'PBO',
  Poanas: 'POA',
  'Pueblo Nuevo': 'PNO',
  Rodeo: 'RDO',
  'San Bernardo': 'SBO',
  'San Dimas': 'SDI',
  'San Juan de Guadalupe': 'SJG',
  'San Juan del Río': 'SJR',
  'San Luis de Cordero': 'SLC',
  'San Pedro del Gallo': 'SPG',
  'Santa Clara': 'SCL',
  'Santiago Papasquiaro': 'SGO',
  Súchil: 'SUC',
  Tamazula: 'TAM',
  Tepehuanes: 'TOP',
  Tlahualilo: 'TLO',
  Topia: 'TEP',
  'Vicente Guerrero': 'VGO',
}

/**
 * La abreviatura del municipio, o el nombre tal cual si no está en la lista:
 * mejor un rótulo largo que uno vacío.
 */
export function abreviaturaDe(municipio: string): string {
  return ABREVIATURA[municipio] ?? municipio
}

export function tieneAbreviatura(municipio: string): boolean {
  return municipio in ABREVIATURA
}
