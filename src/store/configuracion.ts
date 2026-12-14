import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { CRITERIOS_LEY, type Criterios } from '../domain/reglas'

/**
 * Si la capa de criterios de interpretación está disponible.
 *
 * Solo en desarrollo. **En producción el simulador es un reflejo de la ley**:
 * corre siempre con `CRITERIOS_LEY` y no hay interruptor que lo cambie, ni
 * siquiera uno guardado de antes. Un dictamen que circula por correo tiene que
 * significar lo mismo para todo el mundo.
 */
export const MODO_DESARROLLO = import.meta.env.DEV

/**
 * Preferencias de la interfaz.
 *
 * Persisten en el navegador, a diferencia del escenario que se arma en el
 * tablero: la primera consideración promete que nada de lo que la persona
 * usuaria ingrese se almacena, y eso habla de las fórmulas y del convenio, no de
 * cómo quiere ver la herramienta.
 */
export interface Opciones {
  /**
   * Muestra en la Fase 2 el porcentaje de votación que sustenta cada posición de
   * rentabilidad: la suma de la alianza en el tablero del convenio, y el
   * porcentaje individual del partido en el suyo. Un partido sin historial no
   * tiene porcentaje y su tablero no muestra ninguno.
   *
   * Encendida de origen: el porcentaje es lo que explica el orden de la columna.
   */
  mostrarRentabilidad: boolean
  /**
   * Muestra en cada distrito del tablero del convenio las siglas del partido al
   * que se le atribuyó.
   *
   * Solo tiene efecto en coalición y candidatura común: es donde el siglado
   * existe como decisión. En postulación individual no hay nada que atribuir, y
   * en los tableros de distritos fuera del convenio la pestaña ya dice de quién
   * son.
   */
  mostrarSiglado: boolean
  /**
   * Muestra sobre la bandeja los controles de llenado rápido.
   *
   * Van apagados de origen y detrás de una opción porque tres de los cuatro
   * escriben sobre lo que ya está armado. Son andamio para probar el motor
   * deprisa, no parte del procedimiento de postulación.
   */
  mostrarLlenadoRapido: boolean
  /**
   * Permite pulsar una fórmula ya colocada para cambiar sus atributos.
   *
   * Va encendida de origen, a diferencia de las demás: no añade nada a la
   * pantalla ni escribe sobre lo armado, sino que ahorra el rodeo de devolver la
   * fórmula a la bandeja para corregirle un género. La opción está para poder
   * quitarla —apagada, la ficha vuelve a ser solo algo que se arrastra—.
   */
  mostrarEditorFormulas: boolean
  /**
   * Avisos sonoros de la interfaz: el rechazo de un movimiento y el cierre de la
   * postulación.
   *
   * Encendida de origen. Ninguno suena por su cuenta: los dos acompañan a algo
   * que la propia persona provocó y que ya está escrito en pantalla, y sirven de
   * canal redundante para quien no estaba mirando esa parte del tablero. La
   * opción existe para poder callarlos: en una sesión con público, un pitido
   * inesperado basta para que alguien apague los sonidos y no vuelva a
   * encenderlos.
   */
  sonidos: boolean
  /**
   * Apila los tres bloques de competitividad en vez de ponerlos en columnas.
   *
   * No es una preferencia estética: en columnas cada distrito dispone de un
   * tercio del ancho y la cabecera se trunca, mientras que apilados ocupan la
   * fila entera y se leen como la lista por bloque que pide el Anexo de los
   * Lineamientos. A cambio hay que bajar por la página para ver los quince.
   *
   * Solo manda de `lg` hacia arriba. Por debajo el tablero se apila de todos
   * modos, porque tres columnas en un teléfono no son una vista.
   *
   * No tiene casilla en el diálogo ni sobrevive a la recarga: se cambia con el
   * botón del propio tablero, que es donde se nota el efecto, y cada sesión
   * vuelve a empezar en columnas. Es una vista de trabajo —se cambia para mirar
   * algo concreto y se vuelve—, no una preferencia que alguien quiera fijar.
   */
  tableroApilado: boolean
}

const INICIALES: Opciones = {
  mostrarRentabilidad: true,
  mostrarSiglado: false,
  mostrarLlenadoRapido: false,
  mostrarEditorFormulas: true,
  sonidos: true,
  tableroApilado: false,
}

interface Configuracion {
  opciones: Opciones
  /**
   * Si el recorrido guiado ya se mostró en este navegador.
   *
   * Va fuera de `opciones` a propósito: no es una preferencia que alguien elija
   * en el diálogo de configuración, es una marca de que algo ya ocurrió. Mezclar
   * las dos cosas pondría en el catálogo una casilla que nadie querría marcar.
   */
  tutorialVisto: boolean
  /**
   * Lecturas alternativas de los artículos ambiguos. Se guardan aquí, pero solo
   * `criteriosVigentes` decide cuáles rigen de verdad.
   */
  criterios: Criterios
  establecer: <K extends keyof Opciones>(opcion: K, valor: Opciones[K]) => void
  marcarTutorialVisto: () => void
  elegirCriterio: <K extends keyof Criterios>(criterio: K, valor: Criterios[K]) => void
}

export const useConfiguracion = create<Configuracion>()(
  persist(
    (set) => ({
      opciones: INICIALES,
      tutorialVisto: false,
      criterios: CRITERIOS_LEY,
      establecer: (opcion, valor) =>
        set((estado) => ({ opciones: { ...estado.opciones, [opcion]: valor } })),
      marcarTutorialVisto: () => set({ tutorialVisto: true }),
      elegirCriterio: (criterio, valor) =>
        set((estado) => ({ criterios: { ...estado.criterios, [criterio]: valor } })),
    }),
    {
      name: 'simulador27:configuracion',
      // Versión 1: el porcentaje de votación pasa a mostrarse de origen. Las
      // opciones se guardan completas, así que un navegador que ya abrió el
      // simulador traería el `false` de antes como si alguien lo hubiera elegido.
      //
      // Versión 2: el margen de la paridad global vuelve a la letra del 23.1.
      // Del 4 al 14 de diciembre de 2026 la lectura de la ley era el 7 u 8, y
      // los criterios también se guardan completos: sin esto, quien abrió la
      // versión de desarrollo en esos días seguiría con la casilla marcada sin
      // haberla marcado nunca. Se restablece una sola vez.
      version: 2,
      migrate: (persistido, version) => {
        let guardado = persistido as
          | { opciones?: Partial<Opciones>; criterios?: Partial<Criterios> }
          | undefined
        if (version < 1 && guardado?.opciones) {
          guardado = { ...guardado, opciones: { ...guardado.opciones, mostrarRentabilidad: true } }
        }
        if (version < 2 && guardado?.criterios?.margenParidad === 'acotado') {
          guardado = {
            ...guardado,
            criterios: { ...guardado.criterios, margenParidad: CRITERIOS_LEY.margenParidad },
          }
        }
        return guardado
      },
      partialize: (estado) => ({
        opciones: estado.opciones,
        tutorialVisto: estado.tutorialVisto,
        criterios: estado.criterios,
      }),
      // Una preferencia guardada antes de que existiera una opción nueva no la
      // trae; sin este merge llegaría como `undefined` en vez de su valor
      // inicial, y la opción parecería apagada sin estarlo.
      merge: (persistido, actual) => {
        const guardado = persistido as
          | {
              opciones?: Partial<Opciones>
              tutorialVisto?: boolean
              criterios?: Partial<Criterios>
            }
          | undefined
        return {
          ...actual,
          opciones: {
            ...actual.opciones,
            ...guardado?.opciones,
            // La disposición del tablero no se hereda de la sesión anterior.
            // Es una vista de trabajo, no una preferencia: se cambia para mirar
            // algo concreto y se vuelve. Cada sesión empieza en columnas, que es
            // la disposición donde los tres bloques se ven a la vez.
            tableroApilado: actual.opciones.tableroApilado,
          },
          tutorialVisto: guardado?.tutorialVisto ?? actual.tutorialVisto,
          // En producción se descarta lo guardado: los criterios de la ley no se
          // heredan de una sesión de desarrollo ni de un navegador ajeno.
          criterios: MODO_DESARROLLO
            ? { ...actual.criterios, ...guardado?.criterios }
            : CRITERIOS_LEY,
        }
      },
    },
  ),
)

/**
 * Los criterios que rigen el dictamen ahora mismo.
 *
 * Es el **único** punto por el que los criterios llegan al motor. Fuera de
 * desarrollo devuelve la ley sin mirar el estado guardado, de modo que no exista
 * ninguna ruta —ni un `localStorage` copiado— capaz de alterar un dictamen de
 * producción.
 */
export function useCriterios(): Criterios {
  const criterios = useConfiguracion((c) => c.criterios)
  return MODO_DESARROLLO ? criterios : CRITERIOS_LEY
}

/**
 * Lo mismo, fuera de React.
 *
 * Lo necesitan las acciones del store que consultan al motor antes de aceptar un
 * movimiento —el rebote del arrastre—, que no son componentes y no pueden usar
 * un hook. Pasa por la **misma** compuerta: fuera de desarrollo devuelve la ley
 * sin mirar lo guardado, así que sigue habiendo un solo camino y una sola
 * garantía.
 */
export function criteriosVigentes(): Criterios {
  return MODO_DESARROLLO ? useConfiguracion.getState().criterios : CRITERIOS_LEY
}
