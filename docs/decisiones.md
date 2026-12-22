# Decisiones de interpretación jurídica

El [Technical Brief v2.0](technical-brief-v2.md) dejaba abiertos varios puntos que el motor de
reglas no puede resolver por sí solo. Estas son las respuestas acordadas, con la consecuencia
técnica de cada una.

## 1. Posición de rentabilidad

Se determina ordenando los 15 distritos de mayor a menor **porcentaje de votación del PEL
2023-2024**. Para un partido que compite individualmente, ese porcentaje lo aprueba el Consejo
General y se usa tal cual; para coaliciones y candidaturas comunes se calcula.

No se usa el total de votos absolutos. Importa porque cambia el orden de forma drástica: entre
7 y 12 de las 15 posiciones se mueven según cuál de las dos medidas se use, y los distritos
tienen padrones muy distintos (el D-III ronda 33 mil votos totales y el D-V, 59 mil).

## 2. Competitividad en coalición o candidatura común

Se **suman los porcentajes individuales** que cada partido integrante obtuvo en el PEL
2023-2024 en cada distrito, y con esas sumas se vuelve a ordenar los 15 distritos de mayor a
menor para generar la rentabilidad de la alianza.

El cuadro aprobado por el Consejo General distingue cinco escenarios según lo que cada partido
hizo en 2023-2024 (individual, coalición, coalición nueva, modificada o idéntica). Los cinco
resuelven a la misma operación: **siempre se parte del porcentaje individual de 2023-2024**. Lo
que cambia entre escenarios es únicamente el fundamento que hay que citar, no el cálculo. Por
eso `competitividad()` es una sola función y no cinco ramas.

| Participación PEL 2023-2024 | Participación PEL 2026-2027 | Regla |
|---|---|---|
| Individual | Coalición | Suma de porcentajes individuales de cada partido |
| Coalición | Individual | Solo el porcentaje individual del partido |
| Individual / Coalición | Coalición nueva (partidos distintos) | Suma de porcentajes individuales |
| Coalición | Coalición modificada (mismos partidos, distintos distritos) | Suma de porcentajes individuales |
| Coalición | Coalición idéntica (mismos partidos) | Suma de porcentajes individuales |

**Pendiente:** el CSV no registra qué partidos fueron coaligados en 2023-2024. Ese dato hace
falta solo para redactar el fundamento, no para calcular.

## 3. Género "No Binario"

Tres reglas distintas, y conviene no confundirlas:

- **Paridad:** las candidaturas no binarias se contabilizan obligatoriamente en los espacios
  del género masculino, por ser el sector que no ha sido discriminado históricamente
  (`generoParaParidad`). Consecuencia: no suman al mínimo de fórmulas encabezadas por mujeres,
  y sí pueden ocupar las posiciones 14 y 15 blindadas.
- **Homogeneidad de fórmula:** si la propietaria es Mujer, el suplente debe ser Mujer — un
  suplente No Binario se **rechaza**. Si la persona propietaria es No Binario, el suplente puede
  ser Hombre, Mujer o No Binario.
- **Acción afirmativa:** un perfil No Binario se reconoce **automáticamente** como del sector
  de diversidad sexual, sin declararlo (`accionAfirmativaEfectiva`).

## 4. Validez de la fórmula frente a acreditación de la cuota

Son dos preguntas distintas y el motor no debe confundirlas:

1. **¿Puede existir esta fórmula?** Solo lo decide el género: si la propietaria es mujer, la
   suplencia debe ser mujer. Nada más.
2. **¿Acredita alguna cuota?** Eso sí exige la fórmula completa: ambos integrantes del mismo
   grupo (discapacidad, diversidad sexual, adultos mayores, migrantes, indígena), o ambos de
   hasta 30 años para la cuota joven.

La homogeneidad de grupo condiciona **contar para la cuota**, no **poder postularse**. Una
fórmula con propietaria indígena y suplencia de la diversidad sexual —o suplencia sin
adscripción alguna— es una candidatura plenamente válida: compite con normalidad y el Instituto
la registra por la **vía ordinaria**. Lo único que pierde es la acreditación.

Tratarla como inválida sería el error más grave que puede cometer esta herramienta: le quitaría
a una persona indígena el derecho a elegir libremente su suplencia, que es exactamente lo
contrario de lo que la acción afirmativa persigue. El simulador debe reflejar el derecho, no
recortarlo.

Consecuencias en el código:

- `validarFormula` devuelve una sola regla, la de género. Se aplica al construir la fórmula.
- `accionAfirmativaAcreditada` y `esFormulaJoven` deciden la acreditación. No rechazan nada.
- La interfaz lo dice en voz alta: la ficha de una fórmula mixta lleva la etiqueta *vía
  ordinaria*, y el creador anticipa qué acreditará antes de agregarla. El silencio se leería
  como un error de la herramienta.

## 4-bis. El Distrito XV no es un espacio reservado

**Corregido.** El motor lo trataba como espacio reservado: rebotaba el arrastre de cualquier
fórmula que no acreditara la adscripción indígena y lo reportaba como incumplimiento. El
articulado no lo sostiene.

> **Artículo 56.1.** …en el caso del distrito con mayor población indígena (Distrito XV), los
> partidos políticos **podrán** postular a una fórmula integrada por personas de origen
> étnico.
>
> **Artículo 56.2.** La postulación de fórmulas integradas por personas de origen étnico en
> distritos distintos al XV será igualmente **optativa más no limitativa**…

«Procurarán» y «optativa» no fundan una prohibición. Impedir una postulación lícita es el error
más grave que puede cometer esta herramienta, y era exactamente el que estaba cometiendo.

Consecuencias en el código:

- `admiteEnDistrito` conserva **un solo** impedimento, la prohibición del artículo 28.2. No hay
  espacios reservados, así que tampoco hay dos reglas que citar fundidas.
- `cuotaIndigena` nunca incumple: informa si la medida se tomó y advierte, cuando procede, que
  ese distrito cae además en posición prohibida para fórmulas encabezadas por mujeres.
- El campo del catálogo pasó de `requiere_indigena` a **`mayoria_indigena`**. Nombra un hecho del
  distrito —los municipios de mayor porcentaje de población indígena, artículo 6.2— y no una
  obligación inexistente. El nombre viejo era la raíz del error.

## 4-ter. Grupos que acreditan la cuota de inclusión de RP

Solo cuatro: **discapacidad permanente, diversidad sexual, personas adultas mayores de sesenta
años y personas migrantes**. La adscripción indígena y la juventud quedan fuera porque la norma
las atiende territorialmente en mayoría relativa —el Distrito XV y una fórmula joven en cualquier
distrito— y no las enumera entre los grupos de RP.

Consecuencia práctica: una fórmula indígena en la posición 2 de la Lista "A" **no** acredita la
cuota de inclusión.

## 4-quater. Los dos sentidos de «encabezar»

La palabra aparece en tres artículos con dos sujetos distintos, y confundirlos cambia por
completo lo que el motor debe verificar.

| | Encabezar una **fórmula** | Encabezar un **bloque** |
|---|---|---|
| Qué significa | Ser la persona propietaria | Ocupar el distrito de mayor votación del bloque |
| De qué depende | De la integración de la candidatura | De la posición de rentabilidad: 1, 6 y 11 |
| Dónde se usa | Paridad general (20.2), blindaje, mayoría en bloques impares (28.4 y 28.5) | Liderazgo de bloque (28.1) |
| En el código | `esMujer(formula.propietario)` | `posicionesCabezaDeBloque` |

El artículo 28.1 es el único que **cruza** los dos: pide una fórmula encabezada por mujer *en la
cabeza* de al menos un bloque. Por eso no cuenta mujeres dentro del bloque —esa es la regla del
28.4— sino que mira exactamente tres distritos.

Los dos sentidos son independientes en las dos direcciones, y el motor lo demuestra con un
tablero de cada signo:

- `HMMMM HMMMM HMMHH` tiene **once** fórmulas encabezadas por mujeres, con mayoría en los bloques
  Alta y Media, y aun así **incumple** el 28.1: las tres cabezas son hombres.
- `HHHHH HHHHH MHHHH` tiene **una sola**, y lo **cumple**: está en la posición 11.

Ese es el sentido de la advertencia que el dictamen da en el caso de infracción —«basta cambiar
una»—: el remedio es mover una fórmula a una cabeza, no aumentar el número de mujeres.

## 5-bis. Quién responde por su propio cincuenta por ciento

**Corregido.** El motor exigía a cada integrante de una alianza la paridad de sus propios
siglados, siempre. El artículo 20 reparte esa carga de forma distinta según la figura, y en un
supuesto **releva expresamente** al partido:

| Figura | Convenio | Cada integrante |
|---|---|---|
| Partido solo | — | Sí, sobre sus quince (art. 23.1) |
| **Coalición total** | Sí, y cuenta para todos | **No existe** (art. 20.2.I) |
| Coalición parcial o flexible | Sí | Sí, sobre **todo el convenio** más lo que postula por su cuenta |
| Candidatura común | Sí | Sí, sobre **todo el convenio** más lo que postula por su cuenta (art. 20.3) |

> **Artículo 20.2, Coalición Total.** La paridad de género se verificará **exclusivamente** sobre
> el conjunto de las candidaturas postuladas por la coalición en su totalidad. Los partidos
> políticos asociados **podrán distribuir los géneros libremente** en los distritos que les
> corresponda siglar…

La corrección destapó una segunda omisión: **el convenio no medía su propio 50%**. `evaluarMR`
solo corría `paridadGeneral` sobre ámbitos consolidados, así que al eximir a los integrantes de
una coalición total nadie habría verificado el conjunto. Ahora el convenio de toda alianza lo
mide, que es lo que el 20.2 y el 20.3 exigen en las cuatro figuras.

### En coalición total no hay paridad por partido, ni a la vista

**Corregido, diciembre de 2026.** Al relevar a los integrantes, el motor conservó un registro por
partido con lo que cada uno siglaba. No se le exigía nada, pero se mostraba: una sección «PAN:
paridad global» con el desglose del siglado en la revisión preliminar, una tira por partido en el
Balance y una fila por partido en el PDF.

Ese registro tenía además un efecto real. El encabezado de la Lista «A» (artículos 53.6 y 53.7)
se calculaba con él. Con una coalición de 8 mujeres y 7 hombres en la que PAN siglaba 2 mujeres
y 6 hombres y PRI 6 mujeres y 1 hombre, PAN debía encabezar con mujer y PRI con hombre.

El 20.2.I verifica la paridad «exclusivamente» sobre el conjunto y deja el siglado a la libre
distribución de los partidos. Cómo se repartan los géneros es un acuerdo interno de la coalición,
ajeno al Instituto. Así que:

- **No se proyecta registro por partido.** El convenio es el único ámbito con paridad, y su
  mensaje dice que cuenta para todos los integrantes.
- **El Balance y el PDF** muestran una sola tira y una sola fila, las del convenio.
- **El encabezado de la Lista «A» de cada integrante** mira la mayoría relativa de la coalición
  completa. En el ejemplo, los dos parten del 8 y 7 y encabezan con hombre.
- **El umbral de once distritos para RP** no cambia: ya se medía sobre todo el convenio.

**La coalición parcial o flexible no cambia.** El 20.2.II dice «las candidaturas de la Coalición
que le correspondan», y el 20.2.I usa el mismo verbo para el siglado: cada integrante sigue
sumando lo que sigla más lo que postula por su cuenta. Sumarle el convenio entero, como en
candidatura común, es justo la lectura que el 20.2.II descarta.

### El margen de la paridad general: al menos la mitad de mujeres

**Revertido el 14 de diciembre de 2026, por indicación del área.** La paridad general se evalúa
como dice el artículo 23.1: «por lo menos 50% de fórmulas del género femenino». Es la mitad
redondeada hacia arriba, sin techo: con nueve, 5 o más fórmulas encabezadas por mujeres.

**Excepción del universo de quince**, por criterio del Consejo General del mismo día: bastan 7, y
se admite postular siete mujeres y ocho hombres o al revés. Sigue sin techo. Ver [Con quince
distritos bastan siete mujeres](#con-quince-distritos-bastan-siete-mujeres).

Del 4 al 14 de diciembre el motor aplicó otra lectura, el «7 u 8»: ningún género por encima de la
mitad redondeada hacia arriba, en los dos sentidos. Se retiró por apartarse de la letra de los
Lineamientos, y se conserva como criterio de desarrollo: `margenParidad: 'acotado'`.

| Universo | Ley (vigente) | Criterio del 7 u 8 (retirado) |
|---|---|---|
| 15 | 7 o más (criterio del Consejo) | 7 u 8 |
| 14 | 7 o más | exactamente 7 |
| 13 | 7 o más | 6 o 7 |
| 11 | 6 o más | 5 o 6 |
| 9 | 5 o más | 4 o 5 |

**Lo que sostenía el criterio retirado**, conservado como registro:

- **Artículo 23.1.** Pide «por lo menos 50% de fórmulas del género femenino y 50% del género
  masculino». Con un número impar los dos pisos no caben a la vez (8 + 8 = 16), así que la
  fórmula sobrante queda libre.
- **Artículo 184, inciso e), fracción I de la LIPEED**, que el 53.6 de los Lineamientos repite.
  Prevé una postulación de mayoría relativa con más del cincuenta por ciento de hombres y la
  compensa encabezando la Lista «A» con una mujer. Con un piso de ocho mujeres esa fracción no
  operaba nunca: en el censo de composiciones válidas de diciembre de 2026, ninguna tenía
  mayoría de hombres.

**Lo que chocaba con la letra** está en el [pendiente 8](pendientes-juridicos.md): el 20.2.1 y
el 20.3.2 dicen «al menos el 50% de mujeres», y el 22.1 supone que se pueden postular más
mujeres que el mínimo.

**Dónde se nota la diferencia.** En un tablero parcial con bloques, el tope del 26.3 y la mayoría
del 28.4 y el 28.5 ya exigen, en todo tamaño impar, justo la mitad redondeada hacia arriba, así
que ahí las dos lecturas solo se distinguen en el techo. Con quince comparten el piso de siete
(ver [Con quince distritos bastan siete mujeres](#con-quince-distritos-bastan-siete-mujeres)) y
también difieren solo en el techo. Donde sí cambian el mínimo es sin bloques —PESD, PV, PER, PAZ y SOMOS— y en los registros consolidados de una
coalición parcial o flexible, que suman lo siglado y lo propio.

### El convenio no se reparte entre los partidos

**Corregido.** El motor aplicaba a la candidatura común la regla de la coalición: a cada
integrante le contaba solo lo que siglaba. Con los quince distritos en el convenio, ocho mujeres
en total y un partido que siglaba ocho con una sola mujer, ese partido fallaba su paridad aunque
el convenio cumpliera y él no postulara nada por su cuenta. La misma distribución, como coalición
total, cumplía.

Las dos fracciones del artículo 20 usan palabras distintas para lo que suma cada partido:

> **Artículo 20.2, fracción II (coalición parcial o flexible).** …sumando las candidaturas de la
> Coalición **que le correspondan** más sus registros individuales fuera de ella.

> **Artículo 20.3, fracción II (candidatura común).** Cada partido político deberá asegurar su
> paridad global **sumando estos espacios** a sus postulaciones individuales fuera de ella…

«Estos espacios» remite a la fracción I: «el total de las candidaturas postuladas de forma
conjunta en el convenio». Y el artículo 5, fracción 5, define la candidatura común como el
convenio para «postular a la misma persona o fórmula». El siglado del convenio dice qué partido
propone cada candidatura —y pesa en la Lista «B»—, pero no reparte las candidaturas para la
paridad.

Así que cada integrante de una candidatura común responde por **todo el convenio más lo que
postula por su cuenta**:

- **Si no postula nada por su cuenta**, su paridad coincide con la del convenio y da el mismo
  resultado. **No es una exención** como la de la coalición total: el 20.3 la sigue exigiendo.
  Por eso no se le emite una nota siempre cumplida, que marcaría en verde una paridad que falta
  cuando el convenio no llega. El mensaje dice que coincide.
- **Si postula por su cuenta**, sus distritos propios se suman al convenio entero, y su paridad
  puede fallar aunque la del convenio cumpla.

La clase de la candidatura común —total o parcial— no interviene en el cálculo: el 20.3 no la
menciona. La paridad sale de lo que cada partido postula.

**Alcanza también a la coalición parcial y flexible, por criterio del Instituto.** Si el convenio
lleva diez mujeres, las diez se le cuentan a cada integrante, firme coalición o candidatura común.
En candidatura común lo sostiene la letra del 20.3; en coalición, el 20.2.II dice «las
candidaturas de la Coalición **que le correspondan**», que admite leerse como lo siglado, y se
adopta la misma regla que en la común: quien firma el convenio postula todo lo que el convenio
abarca, y el siglado sirve al reparto de votos, al financiamiento y a la Lista «B», no a la
paridad. Queda anotada la letra del artículo para que el área jurídica la tenga a la vista.

### El encabezado de la Lista «A» mira lo que se postula, no lo que se sigla

**Corregido.** El encabezado compensatorio se calculaba sobre el mismo universo que la paridad, y
eso daba encabezados contradictorios entre socios del mismo convenio. Con once distritos
siglados 5 al PAN y 6 al PRI y seis mujeres en total, el convenio está en mayoría femenina y los
dos deben encabezar con hombre; medido sobre lo siglado, al PRI le salían tres de seis —una
equivalencia que no existe— y quedaba libre de elegir.

Los dos universos no coinciden, y es por el articulado:

> **Artículo 20.2, fracción II.** …sumando las candidaturas de la Coalición **que le correspondan**
> más sus registros individuales fuera de ella.

> **Artículo 53, numeral 6.** Si de las postulaciones, más del 50% **en los distritos por el
> principio de mayoría relativa** corresponde a hombres, la primera candidatura por el principio de
> representación proporcional deberá ser para una mujer…

La paridad está acotada a lo que le corresponde a cada partido; el encabezado habla de las
postulaciones sin acotarlas. Así que el encabezado se calcula sobre la **huella de participación**
—el convenio entero más los distritos propios—, la misma que decide el derecho a la lista
(artículo 75.1.I). Es la regla que ya estaba escrita arriba: postular no es siglar.

Alcanza a las tres figuras. En coalición total ya era así por otra vía; en candidatura común
coincide con su paridad; en coalición parcial o flexible es donde cambia, y es donde estaba el
defecto. Un integrante que sigló cero distritos queda obligado igual, porque postula en todos los
del convenio.

`Ambito.paridadPropia` es el campo que lo decide, y su comentario lleva el reparto completo.

En coalición total **no se proyecta ámbito consolidado**: el dictamen emite una sola paridad, la
del convenio, y ninguna por partido. Hubo una versión que sí emitía al integrante exento una nota
`Paridad global del partido`, cumplida siempre, para que el silencio no se leyera como una falla;
se retiró al dejar de proyectarse el registro por partido. Si vuelve a hacer falta, es una nota
que añadir, no un ámbito que recuperar.

## 6. Coalición parcial y flexible

El convenio no tiene que abarcar los quince distritos. Los que quedan fuera **no** son distritos
sin decidir: son distritos donde **cada integrante compite por su cuenta**, con su propia fórmula
y su propia fuerza electoral. Según cuántos abarque, la coalición es Total, Parcial o Flexible.

Esto parte en tres lo que antes era una sola cosa.

### La candidatura común tiene su propia escala

**Corregido.** El motor clasificaba la candidatura común con la escala de la coalición del
artículo 9.1: total, parcial, flexible y, por debajo de cuatro distritos, insuficiente. Una
candidatura común con tres distritos en el convenio se marcaba como incumplida, con un mensaje que
hablaba de «coalición flexible».

La candidatura común es **total con los quince distritos y parcial con menos**. No tiene clase
flexible ni mínimo de distritos. Lo confirmó el área el 4 de diciembre de 2026.

La clase sale de cuántos distritos abarca el convenio, no de lo que cada integrante postule por su
cuenta fuera de él. Tampoco interviene en la paridad: ver *En candidatura común el convenio no se
reparte entre los partidos*, en el apartado 5-bis.

El PDF imprimía la clase como «Coalición» fijo, sin mirar la modalidad. Ahora imprime la figura
que es.

### Un convenio acordado como total lo sigue siendo aunque no postule en algún distrito

La clase del convenio es la que se acuerda, y no se pierde porque la alianza decida después no
postular en uno o varios de sus distritos. Vale para las dos figuras: para la candidatura común lo
confirmó el área el 4 de diciembre de 2026, y para la coalición el mismo día. En la coalición
total eso significa que sus integrantes **conservan la exención** de paridad propia del artículo
20.2.

Antes no había forma de representarlo: el tablero del convenio no podía retirar distritos, y la
única salida era sacarlos del convenio, con lo que una coalición total pasaba a parcial.

Ahora un distrito puede quedar **en el convenio sin postulación** (`convenio-sin-postular`). Ese
distrito:

- **Cuenta para la clase.** Es lo único para lo que cuenta.
- **Sale del tablero del convenio.** Los bloques se rehacen sin él, por el artículo 27.
- **No cuenta para la paridad** ni para el **umbral de once distritos** de la representación
  proporcional: ahí no se registra ninguna candidatura.
- **Conserva el siglado**, así que volver a postular lo devuelve a su partido. En la Fase 1 sigue
  en la columna de su partido, marcado «No postula».

Es un modo propio de la postulación y no una bandera dentro de `convenio`: todo lo que cuenta los
distritos del convenio pregunta por `'convenio'`, y así ninguno puede incluir por descuido un
distrito donde no hay candidatura.

### Integración parcial de bloques (Artículo 27)

Un ámbito parcial **no hereda** las posiciones del ranking de quince: se aísla, se reordena y se
reparte en tres bloques propios.

1. **Aislamiento.** Se toman solo los distritos del ámbito.
2. **Ordenamiento.** Se ordenan de mayor a menor por el porcentaje de quien los postula: el
   individual del partido para los que juega solo, la suma de la alianza para los del convenio.
3. **Renumeración.** Posiciones 1 a N, no las que ocupaban entre los quince.
4. **Reparto asimétrico.** Tres bloques forzosos; cuando N no es divisible entre tres, el
   excedente lo absorben los primeros. Siete distritos dan **3-2-2**; ocho, **3-3-2**; quince,
   5-5-5.

Con PRI-PAN y siete distritos fuera del convenio, el **Distrito X** queda en la **posición 1,
bloque Alta** para el PRI y en la **7, bloque Baja** para el PAN. No es una inconsistencia: son
dos competencias distintas sobre el mismo mapa.

De ahí que `DistritoActivo` guarde la competitividad de la alianza —la que sirve para negociar el
convenio— y que cada ámbito calcule la suya al proyectarse, en `DistritoEvaluado`.

**El convenio también se reintegra.** El artículo habla de los distritos que un partido juega
solo, pero un convenio de ocho distritos es igual de parcial, y dejarlo con las posiciones del
ranking de quince lo mediría con una vara que no le corresponde. Se aplica el mismo
procedimiento. **Conviene confirmarlo.**

### Consecuencias sobre las reglas de posición

Reintegrar los bloques mueve dos reglas que estaban ancladas a números fijos:

- **Blindaje.** Deja de ser «las posiciones 14 y 15» y pasa a ser «las dos de menor votación
  **del bloque Bajo** de este ámbito»: en un tablero de siete, la sexta y la séptima.

  Las dos mitades de esa frase importan y ninguna sobra. Que sea **relativa al ámbito** evita que
  el blindaje se evapore en los tableros parciales, que es donde más fácil resulta relegar a las
  mujeres. Que esté **dentro del bloque Bajo** evita el error contrario, que es peor: en un
  tablero de dos distritos el reparto es 1-1-0, y «las dos últimas del ámbito» serían las
  posiciones 1 y 2 —bloque Alto y Medio—, con lo que una regla escrita para impedir que se
  arrincone a las mujeres acabaría prohibiéndolas en la zona más rentable.

  Un test recorre los tamaños de 1 a 15 y comprueba que toda posición blindada cae en el bloque
  Bajo.

  **Excepción expresa del artículo 28.7.** Cuando los tres bloques se integran por dos distritos
  cada uno —el reparto 2-2-2, que solo ocurre con seis—, la prohibición alcanza únicamente al
  último distrito, no a los dos. El motor cerraba los dos, con lo que el bloque bajo quedaba sin
  ningún lugar para mujeres: el ámbito admitía a lo sumo dos fórmulas encabezadas por mujeres
  cuando el piso del cincuenta por ciento pide tres, y ningún acomodo cumplía. Corregido; ver
  [tableros-parciales.md](tableros-parciales.md).
- **Liderazgo de bloque (28.1).** La norma se condiciona a sí misma: exige que uno de los tres
  bloques lo encabece una mujer *«en el caso de que se conformen los tres bloques de
  competitividad con los quince distritos del Estado»*. En un tablero parcial no aplica. El motor
  la evalúa solo cuando `distritos.length === 15`.
- **Cabezas de bloque.** Dejan de ser 1, 6 y 11 y pasan a ser la primera posición de cada bloque
  según el reparto: en un tablero de siete, 1, 4 y 6. Solo las usa el 28.1, así que en la práctica
  siguen siendo 1, 6 y 11.
- **Mayoría femenina en bloques impares (28.4 y 28.5).** Corren en todos los tableros con
  bloques **salvo el de quince**, donde las releva el 28.1. Es criterio del Consejo General; ver
  [Con los quince distritos rige el 28.1](#con-los-quince-distritos-rige-el-281-no-el-284).
- **Máximo por bloque.** El techo de tres por género era la mitad de cinco redondeada hacia
  arriba. Generalizado: `ceil(tamaño / 2)`. En un bloque de tres el máximo es 2; en uno de dos, 1.

### Tableros que no se acumulan

*Artículo 28, numeral 8 de los Lineamientos:* las candidaturas que un partido registra
individualmente **no son acumulables** a las de la coalición para la paridad transversal. Por eso
las reglas que dependen de dónde cae cada distrito —bloques, liderazgo, blindaje, cuota indígena—
se evalúan en tableros separados:

- uno para el convenio, con el ranking de la alianza;
- uno por cada integrante, con su ranking propio y solo sus distritos fuera del convenio.

### Postular no es siglar

De aquí salen dos universos distintos que conviene no confundir, porque el motor los usa para
cosas distintas:

| | Qué contiene | Para qué sirve |
|---|---|---|
| **Candidaturas propias** | Lo que el partido **sigló** + lo que postula por su cuenta | Paridad general en coalición parcial o flexible (art. 20.2.II) |
| **Huella de participación** | **Todo** el convenio + lo que postula por su cuenta | Umbral de once distritos para RP (art. 75, numeral 1, fracción I) |

Firmar un convenio es postular en **todos** los distritos que abarca, con independencia de a
quién se siglen. El siglado tiene efectos precisos y acotados —reparto de votos, financiamiento y
de dónde se nutre la Lista "B" (art. 76.1)— pero **no acota el territorio en que el partido
postula**.

Medir el umbral sobre lo siglado era un defecto claro, no una interpretación discutible: con un
convenio de doce repartido seis y seis, ningún integrante podía pasar de nueve, así que la regla
quedaba insatisfacible y bloqueaba el dictamen para siempre. Con la huella, el PAN acredita doce
solo por el convenio, y quince si además postula en los tres huérfanos.

La regla se agrupa en el dictamen bajo la Lista "A" del partido, que es lo que habilita.

### La prohibición del 28.2 cierra una sola posición en los tableros de once

Acuerdo del Consejo General, y el único tamaño donde el simulador se aparta de la lectura literal
del artículo 28.2.

Once distritos se reparten 4-4-3. Con las dos últimas posiciones cerradas, el ámbito admite como
máximo cinco fórmulas encabezadas por mujeres y el piso del artículo 23.1 pide seis: **ningún
acomodo de los 2 048 posibles cumple a la vez el 23.1, el 28.5 y la paridad de cada bloque**. Y
once no es un tamaño cualquiera: es el mínimo que el artículo 75, numeral 1, fracción I exige para
tener derecho a la asignación de representación proporcional, de modo que quien postulara
exactamente ese mínimo quedaba sin salida.

Cerrando solo la última posición se abre el reparto 2-2-2, que satisface las tres exigencias.

**Alcanza solo a once.** Los tableros de 5, 7 y 8 siguen sin composición válida y el motor los
sigue reportando como tales, en `docs/pendientes-juridicos.md`. Existe implementada una lectura
general que resolvería los tres —`blindajeProporcional`, que gradúa la prohibición en cualquier
tamaño apoyándose en el «en proporción al número de distritos que integre cada bloque» del
artículo 27, numeral 1, punto V—, pero **no corre en producción**: adoptarla es una decisión
distinta y más amplia que la que se tomó.

**No se anuncia en pantalla.** No hay leyenda, aviso ni nota que explique la particularidad: el
tablero de once sencillamente cierra una posición en vez de dos. Quien mire el dictamen verá la
regla del 28.2 cumplida con una sola posición vedada, sin más.

### Once no es un mínimo de registro

El artículo 75, numeral 1, fracción I no obliga a postular en once distritos: fija la condición
para tener **derecho a la asignación** de representación proporcional. Nada en los Lineamientos
ni en la Ley Local impone un mínimo de candidaturas de mayoría relativa.

El motor lo trataba como un pendiente de llenado —`gravedad: 'por-completar'`— y, como
`esCerrable` exige que todas las reglas cumplan, **una postulación perfectamente legal no podía
cerrarse**: a quien postulaba en diez distritos el dictamen le reprochaba «faltan 1», como si
tuviera un hueco, cuando lo que tenía era una decisión.

La regla pasa a llamarse `Derecho a la asignación de RP` y reparte así sus veredictos:

| Distritos que abarca | Lista "A" | Veredicto |
|---|---|---|
| ≥ 11 | cualquiera | acreditado; o pendiente mientras falten fórmulas por colocar |
| < 11 | vacía | **cumple**: la MR es válida y no hay nada que reparar. Cierra |
| < 11 | con fórmulas | **incumple · sustitución**: se postula una lista sin derecho a ella |

De ahí la distinción entre dos cantidades que el motor no separaba, y que `accesoRP` ahora
devuelve juntas:

- **Abarcados** — en cuántos distritos el partido *va a* postular, se haya colocado la fórmula o
  no. Es lo que se decide en la Fase 1.
- **Registradas** — cuántas fórmulas lleva colocadas.

Medir el acceso sobre las registradas haría parpadear el veredicto durante la captura: el
partido perdería el derecho a RP cada vez que retirara una fórmula del distrito once.

**No se bloquea la captura de la Lista "A".** Es la línea de siempre —el simulador refleja, no
impide—: la lista de un partido sin derecho se marca en pantalla y se puede armar igual, para ver
cómo quedaría. Lo que no se puede es cerrar la postulación con ella llena, porque ese escenario
no existe jurídicamente. Y a ese partido no se le reprochan la alternancia ni el encabezado
compensatorio de una lista que no va a registrar: `evaluarListaRP` sustituye las tres reglas por
una que dice por qué no se evalúan.

### La cuota joven es de la alianza; la de la Lista "A", de cada partido

El contraste entre dos artículos decide dónde vive cada cuota:

| | Sujeto obligado | Ámbito donde se evalúa |
|---|---|---|
| **Joven en MR** (art. 54.1) | «partidos políticos, **coaliciones** o candidaturas comunes» | El tablero |
| **Grupos en desventaja en Lista "A"** (art. 55.1) | «partidos políticos **de manera individual**» | La lista de cada partido |

Al enlistar a las coaliciones como sujetos capaces de cumplir, el 54.1 permite que **una sola
fórmula joven libere a todos los integrantes** dentro del convenio, y el 54.2 lo dice con todas
sus letras. Medirla sobre el consolidado de cada partido —como hacía el motor— exigía dos
fórmulas a una coalición de dos, que es obligar a algo que la ley no pide.

El 55.1 dice lo contrario, y por eso la cuota de inclusión de RP sigue evaluándose lista por
lista. Los dos artículos se leen juntos: si el legislador hubiera querido lo mismo en ambos, no
habría cambiado la enumeración del sujeto.

### El artículo 54.2 decide dónde se cumple la medida joven

**Corregido, diciembre de 2026.** El motor evaluaba cada tablero por separado. El convenio
siempre exigía una fórmula joven, y cada tablero individual exigía la suya por la proporción del
27.1.V, aunque el convenio ya la llevara. Fallaba en los dos sentidos frente al 54.2:

> **Artículo 54.2.** …la obligación prevista en el numeral anterior se tendrá por cumplida para
> la totalidad de los partidos políticos integrantes si la fórmula de personas jóvenes es
> postulada dentro de los distritos que comprenda el convenio respectivo. De no ser así, cada uno
> de los partidos políticos coaligados o en Candidatura Común, deberá cumplir con dicha
> postulación de manera individual en sus registros fuera del convenio.

Ahora:

| Situación | Convenio | Tablero individual de cada integrante |
|---|---|---|
| El convenio lleva fórmula joven | Cumple por todos | No debe nada |
| No la lleva, y todos postulan fuera | No incumple: la obligación pasa a cada integrante | Debe una |
| No la lleva, y algún integrante no postula fuera | Debe una: es el único sitio donde ese integrante puede cumplir | Debe una |
| Coalición total | Debe una | — |

**Sin proporción fuera del convenio.** El 54.2 manda cumplir «dicha postulación», que es la del
54.1: cuando menos una fórmula, tenga el tablero los distritos que tenga. La graduación del
27.1.V que el motor aplicaba antes ya no corre. Es la pregunta del
[pendiente 4](pendientes-juridicos.md), resuelta en el sentido del 54.2 por indicación del área.

### La proporción del artículo 27, numeral 1, punto V

**Superado** por la sección anterior: se conserva como registro de la lectura que el motor
aplicó hasta diciembre de 2026.

El convenio no cubre lo que cada partido postula por su cuenta. Ahí la medida vuelve, pero «en
proporción al número de distritos que integre cada bloque, y **en lo que resulte aplicable**».
Una fórmula por cada quince distritos, redondeada:

| Distritos fuera del convenio | 15 | 11 | 8 | 7 | 3 | 2 |
|---|---|---|---|---|---|---|
| Fórmulas jóvenes exigidas | 1 | 1 | 1 | 0 | 0 | 0 |

El umbral cae en **ocho**, más de la mitad. Por debajo la cuota es matemáticamente inaplicable, y
el dictamen lo dice con esas palabras —*«Cumplido por inaplicabilidad matemática»*— en vez de
guardar silencio.

Sin esta segunda mitad la regla se vaciaría: un partido metería cuatro distritos en un convenio
flexible con una fórmula joven y quedaría liberado de los once que postula solo. Con ella, esos
once le exigen la suya.

**El contraargumento, que conviene tener presente.** Cuando la ley aborda fracciones en otro
rubro —el artículo 9.3, para integrar coaliciones— manda tomar «siempre el número entero
siguiente», es decir un `ceil()`. Un revisor del Consejo General que trasladara ese criterio a las
cuotas de vulnerabilidad exigiría fórmula joven incluso en un tablero de un distrito. La frase «y
en lo que resulte aplicable» del 27.1.V es lo que sostiene el redondeo natural frente a esa lectura;
si el Consejo optara por el `ceil()`, el cambio es una línea en `minimoJovenes`.

**Asimetría deliberada.** El convenio exige una fórmula joven aunque abarque solo cuatro
distritos: el 54.1 no habla de proporción, y la proporcionalidad del 27.1.V está escrita para los
distritos que se postulan individualmente.

### Registro unificado

*Artículo 20, numeral 2:* para el 50% de mujeres, cada partido responde por **todo lo que
registra**, dentro y fuera del convenio. Un partido que sigló 8 distritos y compite solo en 7
tiene un universo de 15 y debe llevar cuando menos 8 fórmulas encabezadas por mujeres.

Ese ámbito consolidado es también el que mira el encabezado compensatorio de la Lista "A",
salvo en coalición total, donde no existe y el encabezado mira la coalición completa. La cuota
joven no: se reparte por tableros conforme al 54.2. El umbral de once distritos tampoco: ese se
mide sobre la huella de participación.

### Matriz de la paridad transversal

Los numerales 4 y 5 del artículo 28 son la misma regla con distinto cupo, y la cláusula *«o solo
uno de ellos»* del 5 cierra el hueco que dejaría una lectura literal del «dos bloques». Entre los
dos cubren cualquier reparto:

| Bloques impares | Numeral | Deben tener mayoría femenina |
|---|---|---|
| 3 | 28.4 | **dos** de ellos |
| 2 ó 1 | 28.5 | **uno** de ellos |
| 0 | — | ninguno |

Aplicado a los repartos que produce el artículo 27:

| n | Bloques | Impares | Exige |
|---|---|---|---|
| 15 | 5-5-5 | 3 | nada por el 28.4: rige el **28.1** |
| 13 | 5-4-4 | 1 | 3 mujeres en el bloque Alto |
| 11 | 4-4-3 | 1 | 2 mujeres en el bloque Bajo |
| 8 | 3-3-2 | 2 | 2 mujeres en el Alto o en el Medio |
| 7 | 3-2-2 | 1 | 2 mujeres en el bloque Alto |
| 6 | 2-2-2 | 0 | nada |
| 2 | 1-1-0 | 2 | 1 mujer en el Alto o en el Medio |

La mayoría de un bloque es más de la mitad, y coincide exactamente con el techo que impone
`paridadBloques`: un bloque impar con mayoría femenina está en su máximo permitido, así que las
dos reglas nunca se contradicen.

Sin bloque impar quedan los repartos de seis (2-2-2) y de doce (4-4-4), que no tienen exigencia
transversal. No es un hueco del motor sino de la aritmética: la norma solo habla de bloques
impares. El de quince sí tiene tres bloques impares, pero ahí la exigencia es la del 28.1.

### Con los quince distritos rige el 28.1, no el 28.4

**Criterio del Consejo General, comunicado el 14 de diciembre de 2026.** El 28.1 se aplica solo
cuando los tres bloques se conforman con los quince distritos, y el 28.4 y el 28.5 solo en los
escenarios parciales. No se suman: al recorrer los tamaños en orden ascendente, cada tablero
parcial con bloques impares responde al 28.4 o al 28.5, y al llegar al de quince se dejan los dos
y se aplica únicamente el 28.1.

Hasta esa fecha el motor los acumulaba en el tablero de quince, porque el 28.4 no está
condicionado por su letra y su supuesto —tres bloques impares— se da con 5-5-5. El 28.4 sigue
corriendo en los otros dos tamaños con tres bloques impares: 3 (1-1-1) y 9 (3-3-3).

Mientras el piso de quince fue ocho, el relevo no cambiaba ningún resultado: ocho mujeres bajo
el tope de tres del 26.3 dejan por fuerza dos bloques con tres, que es lo que el 28.4 pedía. Al
bajar el piso a siete (sección siguiente), el reparto 3-2-2 queda permitido.

En el código: `evaluarMR` en [`mr.ts`](../src/domain/reglas/mr.ts) elige entre `liderazgoBloque`
y `mayoriaBloqueImpar` por el tamaño del tablero, y `mayoriasExigidas` en
[`holgura.ts`](../src/domain/reglas/holgura.ts) devuelve cero con quince para el cálculo de
holgura y el reparto sugerido. La nota del criterio no aparece en la interfaz: el dictamen cita
solo el articulado.

### Con quince distritos bastan siete mujeres

**Criterio del Consejo General, comunicado el 14 de diciembre de 2026.** Con un universo de quince
se admite postular siete fórmulas encabezadas por mujeres y ocho por hombres, o al revés. Es
consecuencia del relevo anterior: el 28.1 solo pide una cabeza de bloque —posición 1, 6 u 11—
con fórmula encabezada por mujer, y era el 28.4 el que forzaba la octava.

El piso de siete alcanza a todo universo de quince, no solo al tablero con bloques: el convenio de
una coalición total, el registro de un partido que postula los quince por su cuenta o que suma
quince entre lo que sigla y lo que postula fuera, y el registro de un partido sin bloques que
postula los quince. Los demás tamaños impares conservan la mitad redondeada hacia arriba. No hay
techo: nueve o más mujeres siguen cumpliendo.

Por bloques, en quince cada bloque de cinco lleva dos o tres mujeres (26.3), y con siete el
reparto es 3-2-2 en cualquier orden. El reparto sugerido propone 2-2-3: el mínimo, con las
mujeres en la posición más alta de cada bloque, así que la cabeza del 28.1 queda cubierta. La
Lista «A» de un partido con siete mujeres y ocho hombres en mayoría relativa empieza con mujer
(53.6 y 75.2).

**Choque con la letra, anotado.** Siete de quince es el 46.7%. Además del 23.1, el 20.2.1
(coalición total) y el 20.3.2 (paridad individual) piden «al menos el 50% de mujeres», y alcanzan
justo a los ámbitos donde se mide el piso. El criterio los desplaza a los tres. A favor de
admitir siete están el 53.6 y el 75.2, que regulan una mayoría relativa con más del 50% de
hombres, y el artículo 184, inciso e), fracción I de la LIPEED. Ver el punto 10 de
[pendientes-juridicos.md](pendientes-juridicos.md).

En el código: `rangoParidad` en [`holgura.ts`](../src/domain/reglas/holgura.ts) devuelve mínimo
siete con un universo de quince bajo `pisoMujeres`. El criterio de desarrollo `acotado` queda con
el mismo piso en quince y solo añade el techo de ocho; en los demás tamaños impares sigue bajando
el piso. Tampoco esta nota aparece en la interfaz.

### El caso de los dos distritos huérfanos

Vale la pena seguirlo entero, porque es donde todas las piezas se tocan. Convenio de trece
distritos, dos fuera, y al PAN le tocó siglar siete:

| Ámbito | n | Bloques | Blindadas | Mínimo de mujeres |
|---|---|---|---|---|
| Convenio de coalición | 13 | 5-4-4 | 12 y 13 | 7 |
| PAN · fuera del convenio | 2 | 1-1-0 | ninguna | — |
| PAN · registro | 15 | — | — | 7 |

- El convenio de trece exige **7** porque el universo es impar y la mayoría corresponde al género
  femenino: `ceil(13/2)`.
- El registro del PAN suma el convenio entero más los dos huérfanos: quince. El siglado no lo
  reparte, y con quince bastan **7**. Ver «El convenio no se reparte entre los partidos».
- El tablero de dos huérfanos reparte 1-1-0. **El bloque Bajo queda vacío, así que el blindaje es
  matemáticamente inoperante** y el partido puede colocar mujeres en cualquiera de los dos, con
  plena libertad táctica. El dictamen lo dice con esas palabras en vez de callar.
- Tampoco corre ahí el 28.5, porque con dos distritos no se conforman los tres bloques. El tablero
  de huérfanos no impone género por sí solo: lo que mande sale del registro consolidado.

Queda un caso degenerado: un ámbito de cero distritos no tiene cabezas de bloque ni bloques
impares, y las dos reglas se dan por satisfechas.

### El 28.4 y el 28.5 no corren donde no se conforman tres bloques

Un partido que postula por su cuenta en **un solo** distrito fuera del convenio formaba un tablero
de uno. Sus bloques son 1-0-0, el Alto es impar, y el 28.5 pedía mayoría de mujeres: la mayoría de
un bloque de uno es una, así que ese distrito tenía que ir encabezado por mujer **siempre**, sin
excepción posible. Con dos distritos pasaba lo mismo en 1-1-0.

Se decide que el 28.4 y el 28.5 **no aplican** cuando el ámbito no alcanza a conformar los tres
bloques, es decir con uno o dos distritos. Los dos artículos hablan de «los tres bloques que se
conformen», y el 27.1.II manda integrar «tres bloques conformados por un número igual de
distritos», que con uno o dos es materialmente imposible. Donde no hay tres bloques no hay
distribución entre bloques que regular, y sostener lo contrario convierte una regla de reparto en
una obligación de género absoluta que la norma no enuncia en ninguna parte.

**Lo que no cambia.** El piso del 23.1 sigue corriendo: `rangoParidad(1)` pide una mujer y
`rangoParidad(2)` también, así que el reparto sugerido para esos tamaños es el mismo de antes. Un
partido que fuera solo a la elección con un distrito seguiría necesitando encabezarlo con mujer,
porque ahí la paridad se mide sobre su propio tablero. Lo que se corrige es el caso del partido
coaligado: su 50% se mide en el registro consolidado, y el tablero de huérfanos ya no le impone
género por su cuenta.

El límite queda en tres distritos, donde 1-1-1 sí conforma los tres bloques y el 28.4 vuelve a
exigir mayoría femenina en dos de ellos.

## Cambios al modelo del brief

1. **`AccionAfirmativa` incorpora `'Adulto Mayor'`.** El brief §4 no lo contemplaba y la
   definición de cuotas sí lo menciona como sector.
2. **`DistritoEstatico` se parte en dos.** `Distrito` es geografía (romano, cabecera,
   `requiere_indigena`), igual para todos los partidos; `Competitividad` es porcentaje, posición
   y bloque, que dependen de quién postula. El brief los tenía fusionados y `requiere_indigena`
   repetido en cada partido.
3. **`bloque` se deriva, no se almacena.** Es el tercio de la posición de rentabilidad.
   Guardar ambos garantiza que algún día se contradigan.

## Interacciones que el motor debe explicar, no solo bloquear

- **Distrito XV blindado.** Para **PAN y MC** el Distrito XV cae en la posición 14, donde las
  mujeres están blindadas y la fórmula indígena es obligatoria: la fórmula será Hombre/Hombre
  indígena forzosamente. No es contradicción legal, pero el diálogo debe citar las dos reglas, y
  eso hace `admiteEnDistrito`.
- **La paridad queda encajonada entre 8 y 9 mujeres.** Si en el bloque Baja las mujeres solo
  caben en las posiciones 11, 12 y 13, el techo de fórmulas encabezadas por mujeres en MR es 9 y
  el piso exigido es 8. Con 3 mujeres en el bloque Baja existe **una sola** configuración
  posible. El motor debe poder responder *por qué* no cabe una mujer en un lugar, no solo
  negarse.

## 5. Encabezado compensatorio de RP

El brief §6.C dice: *"Si MR Individual > 50% Hombres → Posición 1 de RP = Bloqueada para
Mujer"*. La frase admite dos lecturas opuestas —"reservada a una mujer" o "vedada a una
mujer"— y la segunda concentraría en el encabezado al género ya sobrerrepresentado, que es lo
contrario de lo que la regla se llama a sí misma. Se implementa la primera: **encabeza el
género subrepresentado en la MR de ese partido**.

Casos límite resueltos:

- **Equivalencia exacta.** Nadie está subrepresentado, así que el partido determina libremente
  el encabezado.
- **Cero distritos siglados.** Se resuelve por la misma vía: cero contra cero es equivalencia y
  el encabezado queda libre. Es la lectura más restrictiva posible del silencio de la norma —no
  se puede compensar una subrepresentación que no existe— y evita inventar una regla que no
  está escrita.
- **MR todavía abierta.** Mientras al partido le queden distritos por asignar, un encabezado
  que hoy contradice la compensación sigue siendo corregible por dos vías (mover la lista o
  mover la MR), así que es `pendiente` y **no dispara rebote**. Solo con la MR cerrada pasa a
  ser infracción.

## Criterios de interpretación

Hay bifurcaciones donde el texto admite más de una lectura razonable y el motor tiene que elegir
una para poder calcular. Hasta ahora cada elección vivía escondida dentro de una función, sin que
nadie pudiera verla ni discutirla. Ahora son un dato con nombre, con el artículo al lado y con
pruebas que corren las dos lecturas: `src/domain/reglas/criterios.ts`.

| Criterio | Artículo | Lectura de la ley | Lectura alterna |
|---|---|---|---|
| `denominadorParidad` | 20.2 | `ambito` — todos los distritos del ámbito | `registradas` — solo las candidaturas colocadas |
| `margenParidad` | 20.2, 20.3 y 23.1 | `pisoMujeres` — al menos la mitad redondeada hacia arriba son mujeres, sin techo; con quince, 7 (criterio del Consejo) | `acotado` — ningún género por encima de esa mitad (retirado el 14 de diciembre de 2026) |
| `aritmeticaImposible` | 27.1.V, 28.2 y 28.5 | `reportar` — se reporta el incumplimiento | `inaplicable` — no resulta exigible |

**`CRITERIOS_LEY` es lo que corre en producción**, sin interruptor. La capa que permite cambiarlos
existe solo en desarrollo y tiene tres candados:

1. La sección del modal está tras `import.meta.env.DEV`, así que Vite la elimina del bundle: las
   cadenas «Criterios de interpretación» y «Solo en desarrollo» no aparecen en `dist`.
2. `useCriterios()` es el **único** camino por el que un criterio llega al motor, y fuera de
   desarrollo devuelve la ley sin mirar el estado guardado. Un `localStorage` copiado de una
   sesión de desarrollo no altera un dictamen de producción.
3. El `merge` del store descarta los criterios persistidos cuando no es desarrollo.

La insignia **«Criterio alterado»** del dictamen sí queda en el bundle de producción, y es
deliberado: es un fusible. Si algún cambio futuro dejara pasar un criterio distinto al de la ley,
el dictamen lo diría en su propia cara en vez de alterarse en silencio. Importa porque un
dictamen circula como captura de pantalla, sin la configuración que lo produjo al lado.

### Qué revela cada uno

**El denominador.** El artículo 20.2 dice «sumando las candidaturas… más sus registros». Leído al
pie de la letra, el universo son las candidaturas efectivamente colocadas: la mitad de lo
colocado, redondeada hacia arriba, deben ser mujeres. El motor mide hoy sobre todos los distritos
del ámbito, que da un objetivo estable desde el primer movimiento pero infla el denominador de
quien decide no contender en algunos distritos fuera del convenio — nada le obliga a postular en
todos. **Creo que la lectura literal es la mejor y que el valor de origen debería cambiar**, pero
esa es una decisión jurídica y no la tomo yo.

**La aritmética imposible.** En ámbitos de **5 y 11 distritos** el bloque bajo queda impar y es el
único, así que el 28.5 le exige mayoría de fórmulas encabezadas por mujeres mientras el 28.2
cierra las posiciones que harían falta. Ningún acomodo lo resuelve. Los dos tamaños son
alcanzables: once es lo que le queda a cada socio de una coalición flexible en el mínimo, y es
además el umbral de registro para RP.

Bajo la lectura de la ley el motor lo reporta y añade que ningún acomodo lo satisface. Bajo la
alterna se apoya en el «y en lo que resulte aplicable» del 27.1.V y lo tiene por no exigible —pero
**lo dice**: la regla sigue en el dictamen con la explicación. Una regla que se esfuma callada es
peor que una que se contradice, porque la contradicción se ve y la ausencia no.

## Abierto

- La acción afirmativa de RP en posiciones 1-3 dice literalmente "un perfil" (brief §6.C). Se
  implementa como fórmula completa, por consistencia con la decisión 4, pero conviene confirmarlo.
- Las posiciones de la Lista "A" de RP se modelan como fórmulas (propietario + suplente); el
  brief no lo dice explícitamente.
- **Umbrales de la coalición parcial y flexible.** `MINIMO_PARCIAL` y `MINIMO_FLEXIBLE` usan el
  estándar federal —la mitad y la cuarta parte de los distritos: 8 y 4 de 15—. Faltan confirmar
  contra la LIPEED y los Lineamientos de Durango.
- **Lista "B".** El artículo 76.1 hace que el siglado determine de qué distritos se nutre la Lista
  "B" —los mejores perdedores— de cada partido. El simulador no la modela: solo cubre la Lista
  "A". Es la única consecuencia del siglado que hoy queda fuera del alcance.
- **Todos los `fundamento_legal` son marcadores.** `src/domain/reglas/fundamentos.ts` describe
  cada regla en prosa pero ninguna cita apunta a articulado vigente: falta sustituirlas por el
  artículo y numeral exactos de la LIPEED y del acuerdo del Consejo General. Auditoría:
  `grep -c PENDIENTE src/domain/reglas/fundamentos.ts`. Hasta entonces el simulador no debe
  usarse con efectos reales.
