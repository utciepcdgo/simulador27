import type { IdPartido } from '../domain/types'

/**
 * Color de marca de cada emblema, para teñir la interfaz.
 *
 * **Curado a mano, y a propósito.** Se intentó derivarlo de los SVG y no es
 * fiable: cuatro de los once —PVEM, PT, MC y MORENA— son exportaciones de
 * Illustrator que llevan dentro los once emblemas en capas, con las inactivas en
 * `display:none`. Su bloque de estilos declara los 43 colores del documento, así
 * que cuál pertenece al emblema visible solo se sabe recorriendo el marcado, no
 * el CSS. Con once partidos fijos durante todo el proceso, un dato curado y
 * auditable vale más que un analizador frágil que falle en silencio.
 *
 * Cada valor está tomado de la paleta que declara el propio archivo del partido.
 *
 * Es dato de presentación, no de dominio: el catálogo guarda identidad —orden de
 * registro, siglas, nombre— y aquí vive cómo se pinta.
 */
export const COLOR_EMBLEMA: Record<IdPartido, string> = {
  1: '#0055B8', // PAN — azul
  2: '#f42c20', // PRI — verde de la banda
  3: '#00AF41', // PVEM — verde
  4: '#E30613', // PT — rojo
  5: '#F08019', // MC — naranja
  6: '#B11F19', // MORENA — guinda
  7: '#662977', // PESD — morado
  8: '#66CDEE', // PV — azul cielo
  9: '#00BAB4', // PER — turquesa
  10: '#682575', // PAZ — morado
  11: '#E2057C', // SOMOS — magenta
}

/**
 * El color de un partido rebajado sobre la superficie de la tarjeta.
 *
 * Se mezcla contra `--card` y no contra blanco, que es lo que mantiene viva la
 * escala en tema oscuro sin una segunda tabla de valores: al cambiar el tema
 * cambia el fondo con el que se mezcla y el tinte se recompone solo.
 *
 * Vive aquí, junto a los colores, para que el tablero y los bloques no acaben
 * con dos expresiones distintas de la misma mezcla.
 */
export function sobreFondo(color: string, porcentaje: number): string {
  return `color-mix(in oklab, ${color} ${porcentaje}%, var(--card))`
}

/**
 * El canal sRGB aproximado de `--card` en cada tema.
 *
 * Hace falta porque el texto se elige sobre el **fondo real**, y el fondo real
 * es el color del partido ya mezclado con la tarjeta. Al rebajarlo por debajo
 * del 100% la mezcla aclara en tema claro y oscurece en el oscuro, así que el
 * mismo color de partido puede necesitar texto distinto en cada uno.
 *
 * Es una aproximación y basta: lo que se decide con ella es blanco o negro, no
 * un valor fino.
 */
const FONDO_TARJETA = { claro: 255, oscuro: 48 } as const

function luminancia(canales: readonly number[]): number {
  const lineal = (c: number) => {
    const v = c / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lineal(canales[0]) + 0.7152 * lineal(canales[1]) + 0.0722 * lineal(canales[2])
}

function canales(color: string): number[] {
  return [0, 1, 2].map((i) => parseInt(color.slice(1 + i * 2, 3 + i * 2), 16))
}

/**
 * Blanco o negro, el que se lea mejor sobre ese color rebajado, en cada tema.
 *
 * A plena intensidad el emblema manda y el texto se adapta, no al revés: los
 * once colores son institucionales y no se tocan. Se elige por luminancia
 * relativa, con la fórmula del propio criterio 1.4.3.
 *
 * **Dos valores y no uno**, porque al 80% no existe ningún color de texto que
 * sirva en los dos temas para el PRI, el PT y SOMOS: la mezcla los lleva a la
 * zona media donde ni el blanco ni el negro alcanzan 4.5:1. Eligiendo por tema,
 * los once pasan —4.6:1 el más justo—. Al 100% bastaba uno solo; en cuanto el
 * fondo se mezcla, deja de bastar.
 */
export function textosSobre(
  color: string,
  porcentaje: number,
): { claro: string; oscuro: string } {
  const elegir = (base: number) => {
    const fondo = luminancia(
      canales(color).map((c) => (c * porcentaje) / 100 + base * (1 - porcentaje / 100)),
    )
    return 1.05 / (fondo + 0.05) > (fondo + 0.05) / 0.055 ? '#ffffff' : '#111111'
  }
  return { claro: elegir(FONDO_TARJETA.claro), oscuro: elegir(FONDO_TARJETA.oscuro) }
}

/**
 * Capas de tinte para el fondo del encabezado.
 *
 * Un halo por integrante, repartidos a lo ancho y anclados por encima del borde
 * superior, de modo que solo entra en pantalla su mitad inferior. En coalición
 * los halos se mezclan donde se tocan, y la franja acaba diciendo de cuántos
 * partidos se compone la alianza sin escribir un número.
 *
 * Se devuelve como `background-image` y no como color sólido porque la opacidad
 * la decide quien lo pinta: el mismo tinte necesita menos presencia sobre papel
 * blanco que sobre fondo oscuro.
 */
export function tinteDeEmblemas(integrantes: readonly IdPartido[]): string {
  return integrantes
    .map((partido, i) => {
      const x = integrantes.length === 1 ? 50 : (i / (integrantes.length - 1)) * 100
      return `radial-gradient(56rem 20rem at ${x}% -8%, ${COLOR_EMBLEMA[partido]}, transparent 68%)`
    })
    .join(', ')
}
