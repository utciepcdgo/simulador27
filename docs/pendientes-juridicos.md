# Pendientes jurídicos

Preguntas abiertas que el simulador **no puede resolver por su cuenta**, porque dependen de cómo
deba leerse el articulado y no de cómo esté escrito el código.

Los cinco primeros salieron de verificar las catorce citas de
`src/domain/reglas/fundamentos.ts` contra el documento aprobado de los Lineamientos PEL
2026-2027, el 13 de septiembre de 2026. Esa revisión corrigió tres citas desplazadas —que ya están
arregladas— y destapó esos cinco puntos de fondo. El sexto es posterior y llegó por otro camino:
al medir qué tableros parciales admiten alguna composición válida.

Los cinco primeros van ordenados por riesgo; del sexto en adelante se numeran al final para no
mover los que ya estaban. **El punto 1 y el punto 5 están resueltos** y se conservan con su
respuesta, porque explican por qué el motor hace hoy lo que hace. El 6 afecta al tamaño de tablero
más probable de todos, y el 7 nació al implementar el 1.

Cada punto tiene un hueco de respuesta al final. Lo que se conteste aquí se traslada al motor, y
donde la respuesta sea «admite las dos lecturas», el destino es
[`criterios.ts`](../src/domain/reglas/criterios.ts), no una decisión enterrada en una función.

**Sobre el método de esa revisión, por lo que no encontró.** Verificó que las catorce citas de
`fundamentos.ts` dijeran lo que el documento dice, y corrigió tres. Lo que un cotejo así no puede
encontrar es un artículo que el motor **nunca citó**: no hay nada que verificar donde no hay cita.
Así se mantuvo durante meses la afirmación de que la candidatura común estaba permitida a los
partidos de nuevo registro, cuando el artículo 11.3 la prohíbe (punto 5).

La revisión que falta es la inversa: recorrer el articulado y preguntar qué no está implementado.
**Ya está hecha**, con el documento incorporado al repositorio el 10 de noviembre de 2026, y su
resultado está en [cotejo-articulado.md](cotejo-articulado.md): veintiocho artículos verificados
contra el motor, dos huecos y tres cosas que siguen sin poder verificarse.

---

## 1 · Los bloques de competitividad no aplican a todos los partidos

**Riesgo: alto.** Es el único punto en el que el motor puede estar evaluando mal a un partido
concreto en este momento.

**Lo que dice el documento**

> **Artículo 23.2.** Los bloques de competitividad no aplicarán a las candidaturas
> independientes, a los partidos políticos nacionales de nuevo registro con acreditación ante el
> Instituto, ni a los partidos políticos locales.

> **Artículo 29.2.** Los criterios establecidos para la integración de los bloques de
> competitividad (paridad transversal), no resultan aplicables a los partidos políticos locales,
> lo anterior, por tratarse del primer Proceso Electoral Local de diputaciones en que participan.

**Lo que hace el motor hoy**

Aplica los bloques a los once partidos por igual, y con ellos todo lo que cuelga de la geometría
del tablero: la paridad por bloque (26.3), la prohibición en distritos de menor votación (28.2),
el liderazgo de bloque (28.1) y la mayoría en bloques impares (28.4 y 28.5).

**Qué cambiaría**

A un partido excluido habría que evaluarle la paridad global y las medidas compensatorias, pero
**no** las cuatro reglas de bloque. Su tablero dejaría de tener bloques, y su dictamen pasaría de
unas diez reglas a unas cinco.

**Lo que necesito para implementarlo**

El registro (`data/partidos-PEL-2026-2027.csv`) solo trae orden, siglas y nombre. No distingue
nacional de local, ni de nuevo registro. Cinco partidos no tienen historial de votación en el
PEL 2023-2024, pero eso no basta: «sin historial» y «local o de nuevo registro» no son lo mismo.

| Partido | ¿Nacional o local? | ¿De nuevo registro? | ¿Se le aplican bloques? |
|---|---|---|---|
| PAN | N | N | S |
| PRI | N | N | S |
| PVEM | N | N | S |
| PT | N | N | S | 
| MC | N | N | S |
| MORENA | N | N | S |
| PESD | L | N | N |
| PV | L | N | N |
| PER | L | N | N |
| PAZ | N | S | N |
| SOMOS | N | S | N |

**La pregunta.** ¿Cuáles de los once quedan fuera de los bloques de competitividad, y por cuál de
los dos supuestos del 23.2?

**Respuesta: RESUELTO.** La tabla de arriba la confirmó el área el 23 de septiembre de 2026. Cinco
partidos quedan fuera: **PESD, PV y PER** por locales (artículos 23.2 y 29.2) y **PAZ y SOMOS** por
nacionales de nuevo registro (artículo 23.2).

Los dos hechos viven ahora en `data/partidos-PEL-2026-2027.csv`, columnas `AMBITO` y
`NUEVO_REGISTRO`, y de ahí los lee `aplicanBloques` en
[`elegibilidad.ts`](../src/domain/reglas/elegibilidad.ts). El dictamen de esos cinco pasó de nueve
reglas de mayoría relativa a tres, más una que dice por qué. Su tablero se presenta en orden
ascendente de distrito, sin posición de rentabilidad y sin bloques.

Y su porcentaje de votación es **nulo, no cero**: cero afirmaría que esa fue su votación válida
emitida, cuando lo que ocurrió es que no hubo elección en la que participar. Al sumar una alianza
el nulo no aporta ni resta, como `SUM`.

---

## 2 · La Lista «A» podría exigir fórmulas del mismo género

**Riesgo: medio.** Afecta a qué fórmulas admite el simulador en la Fase 3.

**Lo que dice el documento**

> **Artículo 5, fracción XXI. Lista "A":** Relación de cinco fórmulas de candidaturas a
> diputaciones por el principio de representación proporcional **conformadas por una persona
> propietaria y suplente del mismo género**, listados en orden de prelación alternando fórmulas
> de género distinto de manera sucesiva…

Frente a la regla general de integración de fórmulas:

> **Artículo 53.1.** En la postulación de candidaturas, cuando la fórmula se encuentre encabezada
> por un hombre se podrá postular como suplente a una mujer o a una persona no binaria.

**Lo que hace el motor hoy**

Usa la misma regla de homogeneidad en los dos principios, así que una fórmula `H-M` es admisible
tanto en un distrito como en la Lista «A».

**Qué cambiaría**

Si manda la definición del 5.XXI, en la Lista «A» solo cabrían `M-M`, `H-H` y `NB-NB`. Las
fórmulas `H-M`, `H-NB` y `NB-M` seguirían siendo válidas en mayoría relativa e inválidas en
representación proporcional.

**La pregunta.** ¿La definición del 5.XXI restringe la composición de las fórmulas de la Lista
«A», o solo describe el caso ordinario sin desplazar la permisión del 53.1?

**Respuesta:**

---

## 3 · La homogeneidad de la medida: ¿obligación o condición de acreditación?

**Riesgo: medio.** Cambia si una fórmula mixta se rechaza o solo deja de acreditar.

**Lo que dice el documento**

> **Artículo 5, fracción XV. Fórmula:** …Asimismo, dicho principio será aplicable a las medidas
> compensatorias, por lo que, si la persona propietaria es postulada bajo alguna de estas
> categorías, la persona suplente **deberá pertenecer obligatoriamente** a esa misma medida.

> **Artículo 5, fracción XVI. Homogeneidad:** …Esta misma exigencia de uniformidad aplicará para
> las medidas compensatorias…; por lo tanto, si la persona propietaria es postulada bajo alguna
> de estas categorías, la persona suplente **deberá acreditar estrictamente** la misma condición
> o adscripción.

**Lo que hace el motor hoy**

Sigue lo decidido en [`decisiones.md` §4](decisiones.md): la fórmula que combina grupos distintos
—propietaria indígena y suplente de la diversidad sexual, por ejemplo— **es válida y se registra**;
lo único que no hace es acreditar la medida.

**Por qué esa lectura sigue en pie**

El artículo condiciona el deber a que la propietaria sea «postulada **bajo** alguna de estas
categorías». Si el partido no invoca la medida para esa fórmula, la propietaria no está postulada
bajo la categoría aunque pertenezca al grupo. Esa distinción es justo la que el simulador guarda
en el campo de adscripción declarada.

El argumento de fondo: tratarlo como requisito de validez le quitaría a una persona indígena el
derecho a elegir libremente su suplencia, que es lo contrario de lo que la acción afirmativa
persigue.

**Qué cambiaría**

Bajo la lectura estricta, el simulador tendría que **rechazar** la fórmula mixta en el momento de
crearla, con rebote, en vez de admitirla y anotar que no acredita.

**La pregunta.** ¿«Postulada bajo alguna de estas categorías» se refiere a que el partido invoque
la medida para esa fórmula, o a que la persona pertenezca al grupo con independencia de que se
invoque?

**Respuesta:**

---

## 4 · El artículo 54.2 es más categórico que la proporción del 27.1.V

**Riesgo: medio.** Afecta a cuándo se tiene por cumplida la medida de personas jóvenes.

**Lo que dice el documento**

> **Artículo 54.2.** Tratándose de coaliciones o candidaturas comunes, la obligación prevista en
> el numeral anterior se tendrá por cumplida para la totalidad de los partidos políticos
> integrantes si la fórmula de personas jóvenes es postulada dentro de los distritos que
> comprenda el convenio respectivo. **De no ser así, cada uno de los partidos políticos coaligados
> o en Candidatura Común, deberá cumplir con dicha postulación de manera individual en sus
> registros fuera del convenio.**

Frente a la regla de postulación parcial:

> **Artículo 27, numeral 1, punto V.** En los distritos en los que participen… deberán cumplir la
> paridad de género y medidas en favor de grupos vulnerables… **en proporción al número de
> distritos que integre cada bloque, y en lo que resulte aplicable**.

**Lo que hace el motor hoy**

Desde diciembre de 2026 sigue el 54.2, por indicación del área. Si el convenio lleva fórmula
joven, ningún tablero individual debe nada. Si no la lleva, cada integrante debe una en sus
distritos fuera del convenio, tenga los distritos que tenga: un partido con tres distritos fuera
está obligado a colocar una de tres. La proporción del 27.1.V ya no corre. Ver
[decisiones](decisiones.md#el-artículo-542-decide-dónde-se-cumple-la-medida-joven).

**Lo que hacía antes**

En el tablero individual de cada partido aplicaba la proporción del 27.1.V, y tenía la medida
por inaplicable cuando el ámbito era tan pequeño que no alcanzaba para una fórmula. Además la
exigía aunque el convenio ya llevara una.

**La pregunta.** ¿El 54.2 desplaza a la proporción del 27.1.V para esta medida en concreto, o el
«en lo que resulte aplicable» sigue graduándolo en tableros pequeños?

**Respuesta:**

---

## 5 · Los partidos nacionales de nuevo registro no pueden postular en conjunto

**Riesgo: bajo.** El simulador permite armar un convenio que la norma prohíbe.

**Lo que dice el documento**

Son **dos** artículos, uno por figura, con el mismo supuesto:

> **Artículo 9.5.** Los partidos políticos nacionales de nuevo registro con acreditación ante el
> Instituto, no podrán suscribir convenio de coalición con otro partido político durante el
> Proceso Electoral Local 2026 – 2027, en términos de lo dispuesto por el artículo 85, numeral 4,
> de la Ley General de Partidos Políticos.

> **Artículo 11.3.** Los partidos políticos nacionales de nuevo registro con acreditación ante el
> Instituto, no podrán suscribir convenio de Candidatura Común durante el Proceso Electoral Local
> 2026 – 2027, en términos de la legislación aplicable.

**La pregunta.** ¿Se reflejan estas prohibiciones en el simulador, o se dejan fuera por ser
restricciones del convenio y no de la postulación?

**Respuesta: RESUELTO.** Se reflejan las dos. La Fase 1 impide constituir el convenio y cita el
artículo de la figura que se intentó —el 9.5 para la coalición, el 11.3 para la candidatura
común—, con el mismo tratamiento que el rebote. A PAZ y SOMOS solo les queda la postulación
individual.

**Esta respuesta estuvo mal durante un tiempo, y conviene saber por qué.** Decía que la
prohibición alcanzaba «solo a la coalición», porque el 9.5 no menciona la candidatura común, y de
ahí concluía que cerrarla habría impedido una postulación que la norma no prohíbe. La conclusión
no se seguía de la premisa: que un artículo no diga algo no significa que ningún otro lo diga. El
11.3 lo decía, en el mismo documento, dos artículos más adelante.

Con esa redacción el simulador dejó abierta a PAZ y SOMOS una figura que la norma les cierra, y
el error se sostuvo a la vista de todos porque estaba escrito aquí con aplomo.

**Queda un fleco.** El 9.5 remite al artículo 85, numeral 4, de la Ley General de Partidos
Políticos, y el 11.3 a «la legislación aplicable», sin precisarla. Ninguno de los dos reenvíos se
ha contrastado contra su texto. Si alguno fuera más amplio que el artículo que lo invoca, la
implementación volvería a quedarse corta.

---

## 6 · Tres tamaños de tablero no admiten ninguna composición válida

**Riesgo: alto por consecuencia, no por error.** El motor no se equivoca: reporta que las reglas
no se pueden cumplir todas, y es verdad. Lo que no puede hacer es decirle al partido qué mover,
porque no hay jugada que lo repare.

**Dónde ocurre**

Cuando un ámbito tiene 5, 7 u 8 distritos. Siete y ocho son lo que le queda a cada socio de una
coalición parcial en el mínimo.

**Once ya no está en la lista.** Era el tamaño más probable de todos —lo que registra quien quiere
derecho a representación proporcional sin postular de más, y el tablero individual de cada socio
de una coalición flexible en el mínimo—, y por eso el Consejo General acordó que ahí la
prohibición del 28.2 alcance solo al último distrito. Con eso el reparto 2-2-2 cumple las tres
exigencias a la vez. El acuerdo es para ese tamaño, no una regla general sobre el 28.2: ver
`posicionesBlindadas` en `src/domain/catalogo/rentabilidad.ts`.

El recorrido completo de los quince tamaños está en
[tableros-parciales.md](tableros-parciales.md).

**Lo que dice el documento**

> **Artículo 27, numeral 1, punto V.** En los distritos en los que participen… deberán cumplir la
> paridad de género y medidas en favor de grupos vulnerables, **así como los criterios que se
> adoptan en estos Lineamientos en proporción al número de distritos que integre cada bloque**, y
> en lo que resulte aplicable.

> **Artículo 28.2.** En el tercer bloque de competitividad (último bloque), **en ningún caso** se
> podrán postular candidaturas del género femenino en los dos últimos distritos de menor
> porcentaje de votación.

> **Artículo 28.7.** En el caso de que los bloques de competitividad se integren por dos distritos
> en cada bloque, en el último de éstos bloques no se deberá postular mujeres en **el último
> distrito** de menor porcentaje de votación.

**Lo que hace el motor hoy**

Aplica el 28.2 con su extensión completa y reporta el incumplimiento. Con `aritmeticaImposible:
'inaplicable'` puede además dispensar la regla del 28.5 que no se puede cumplir, diciéndolo.

**La lectura que se propone**

Graduar **la prohibición**, que es la que colisiona, en vez de dispensar la regla con la que
colisiona. El piso del 23.1 y la mayoría del 28.4 y 28.5 no ceden; el 28.2 se aplica con la mayor
extensión que quepa sin dejar al ámbito sin salida. Está implementada como tercer valor del
criterio —`blindajeProporcional`—, **solo en desarrollo**.

| n | Bloques | Prohibidas hoy | Graduadas | Reparto que se abre |
|--:|---|---|---|---|
| 5 | 2-2-1 | 5 | ninguna | 1-1-1 |
| 7 | 3-2-2 | 6, 7 | 7 | 2-1-1 |
| 8 | 3-3-2 | 7, 8 | 8 | 1-2-1 |
| 11 | 4-4-3 | 10, 11 | 11 | 2-2-2 |

Los otros once tamaños no se mueven, y en ninguno cierra una posición que la lectura literal deje
abierta.

**Lo que la sostiene**

Con seis distritos el cálculo llega por su cuenta a un solo distrito cerrado, que es lo que el
28.7 manda por escrito para ese caso exacto. El único tamaño parcial que el reglamento resuelve de
su puño y letra es también el único donde se puede contrastar el modelo, y coinciden. Eso la
vuelve una generalización de la lógica del propio redactor, no una interpretación creativa.

**Lo que puede objetarse**

«En ningún caso» es la fórmula más dura del documento, y el artículo 27 trata de *integrar
bloques*, no de graduar prohibiciones. Y en n = 5 la prohibición no se reduce: se anula, y el
único distrito del bloque bajo queda obligatoriamente para una mujer, que es el daño que describe
el artículo 21.1. Para ese caso concreto hay una salida más corta —que un bloque bajo de un solo
distrito no tiene «dos últimos distritos» y queda fuera del alcance del 28.2—, y no necesita nada
de esto.

**La pregunta.** ¿El «en proporción al número de distritos que integre cada bloque» del punto V
alcanza a la prohibición del 28.2, de modo que se gradúe con el tamaño del bloque bajo como ya lo
hace el 28.7? ¿O «en ningún caso» la blinda, y lo que cede es la regla de mayoría?

**Respuesta:**

---

## 7 · Sin bloques, ¿sigue vinculando el artículo 21.1?

**Riesgo: medio.** Afecta a los cinco partidos que acaban de quedar fuera de los bloques.

**De dónde sale**

Al implementar la exención del 23.2 caen las cuatro reglas que cuelgan de la geometría del tablero,
y entre ellas la prohibición del 28.2. Es coherente: ese artículo vive en el capítulo «De la
postulación de mujeres en los bloques de competitividad», y sin bloques no tiene dónde operar.

La consecuencia es que hoy **PESD, PV, PER, PAZ y SOMOS pueden colocar fórmulas encabezadas por
mujeres en sus distritos de menor votación sin que nada lo impida**.

**Lo que dice el documento**

> **Artículo 21, numeral 1.** En ningún caso se admitirá postular candidaturas de forma exclusiva
> de mujeres en los distritos de menor votación, obligación que corresponde a cada partido en lo
> individual aun cuando compita en coalición o candidatura común.

Ese artículo **no está en el capítulo de los bloques**, habla de «los distritos de menor votación»
sin referirse a un bloque bajo, y dice expresamente que la obligación es de cada partido en lo
individual.

**Las dos lecturas**

Que el 21.1 sea una regla autónoma, y entonces siga vinculando a los cinco aunque no tengan
bloques. O que sea el enunciado general que el 28.2 concreta, y entonces se vaya con él.

Hay una dificultad práctica en la primera: sin porcentaje de votación, **esos partidos no tienen
«distritos de menor votación»**. Habría que decidir cuáles lo son —¿los de mayor número?, ¿los de
menor población?— y eso ya no lo dice el articulado.

**La pregunta.** ¿El artículo 21.1 vincula por su cuenta a un partido sin bloques de
competitividad? Y si vincula, ¿sobre qué distritos se mide, si no hay votación con la que
ordenarlos?

**Respuesta:**

---

## 8 · El margen de siete u ocho frente a la letra de los artículos 20 y 22

**Resuelto el 14 de diciembre de 2026.** El simulador vuelve a la letra del artículo 23.1: al
menos la mitad redondeada hacia arriba de fórmulas encabezadas por mujeres, sin techo. El 7 u 8
queda como criterio de desarrollo. Ver
[decisiones.md](decisiones.md#el-margen-de-la-paridad-general-al-menos-la-mitad-de-mujeres).

**De dónde salía**

El simulador aplicó del 4 al 14 de diciembre un margen de 7 u 8 fórmulas de cada género con
quince distritos, en los dos sentidos. Está en `margenParidad` de `criterios.ts`, con el valor
`acotado`.

**Lo que dice el documento**

> **Artículo 20.2.1, Coalición Total.** …siempre que el resultado final de la Coalición
> garantice, al menos, el 50% de mujeres.

> **Artículo 20.3.2, Paridad individual.** …de forma que el gran total de sus candidaturas dé como
> resultado al menos el 50% de mujeres.

> **Artículo 22.1.** Los partidos políticos no podrán postular menos mujeres de las que se
> establezcan en los presentes Lineamientos para cada bloque de competitividad, ya que tal
> distribución constituye el referente mínimo para garantizar la paridad, aun cuando realicen una
> mayor postulación de ellas en cualquiera de los otros bloques.

**Los dos choques**

- **Con el 20.2.1 y el 20.3.2.** Siete de quince es el 46.7%. Esos dos numerales ponen piso solo a
  las mujeres y lo ponen en el cincuenta por ciento.
- **Con el 22.1.** Supone que un partido puede postular más mujeres que el mínimo de los bloques.
  Con bloques, ese mínimo ya es ocho de quince, así que el techo de ocho deja la «mayor
  postulación» sin espacio.

**La pregunta.** ¿El acuerdo del Consejo General que fija el margen dice expresamente que
desplaza la letra del 20.2.1, el 20.3.2 y el 22.1? Si no lo dice, ¿conviene que lo diga antes del
registro?

**Respuesta:** El área indicó evaluar la paridad literalmente como dicen los Lineamientos: al
menos el 50% de fórmulas de mujeres (artículo 23.1).

---

## 9 · ¿El 28.1 se suma al 28.4 con los quince distritos, o lo releva?

**Resuelto el 14 de diciembre de 2026** por criterio del Consejo General: lo releva. Ver
[decisiones.md](decisiones.md#con-los-quince-distritos-rige-el-281-no-el-284).

**De dónde salía**

El 28.1 está condicionado a que los tres bloques se conformen con los quince distritos del Estado.
El 28.4 no tiene esa condición, y su supuesto —los tres bloques impares— también se da con quince,
en 5-5-5. El motor aplicaba los dos en ese tablero.

**La pregunta.** Con los quince distritos, ¿rige solo el 28.1, o el 28.1 y el 28.4 a la vez?

**Respuesta:** Criterio del Consejo General, comunicado el 14 de diciembre de 2026. El 28.1
aplica solo con los quince distritos, y el 28.4 y el 28.5 solo en los escenarios parciales. Con
los quince se aplica únicamente el 28.1.

---

## 10 · Siete de quince frente a la letra de los artículos 20 y 23

**Aplicado el 14 de diciembre de 2026** por criterio del Consejo General: con un universo de
quince se admiten siete fórmulas encabezadas por mujeres y ocho por hombres, o al revés. Ver
[decisiones.md](decisiones.md#con-quince-distritos-bastan-siete-mujeres).

**Lo que queda abierto**

Siete de quince es el 46.7%, y tres numerales piden al menos el 50% de mujeres: el 23.1, el
20.2.1 (coalición total) y el 20.3.2 (paridad individual). Los dos del artículo 20 alcanzan
justo a los ámbitos donde se mide el piso. A favor del criterio están el 53.6 y el 75.2, que
regulan una mayoría relativa con más del 50% de hombres, y el artículo 184, inciso e), fracción I
de la LIPEED.

**La pregunta.** ¿El acuerdo del Consejo General que fija el criterio dice expresamente que
desplaza la letra del 23.1, el 20.2.1 y el 20.3.2 con quince distritos? Si no lo dice, ¿conviene
que lo diga antes del registro?

**Respuesta:**

---

## Fuera de alcance, anotado para que no se vuelva a preguntar

**Artículo 76.1 — registro simultáneo por ambos principios.** Permite registrar hasta dos
candidaturas a la vez por mayoría relativa y representación proporcional. El simulador **no puede
modelarlo**: trabaja con fórmulas anónimas y no sabe si dos fórmulas de dos listas son la misma
persona. Detectarlo exigiría capturar identidad, que está fuera de alcance por diseño.
