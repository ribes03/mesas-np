# Mesas de boda: visualizador de P contra NP

## Objetivo

Aplicación web local que muestra, con el problema de las mesas de una boda, la diferencia entre:

- **Comprobar** un reparto (rápido siempre).
- **Encontrar** un reparto con 2 mesas (rápido: hay truco).
- **Encontrar** un reparto con 3 o más mesas (el mejor método conocido explota de forma exponencial).

Quien la use debe poder *ver* el salto de polinómico a exponencial, no solo leerlo.

Además, la aplicación debe poder **enseñarse a terceros**: cualquier caso o resultado interesante tiene que poder compartirse con un enlace y reproducirse exactamente en otra máquina (ver "Demo compartible y reproducible").

## El problema

- Hay `n` invitados y una lista de **parejas enfadadas**: parejas de invitados que no pueden compartir mesa.
- Hay `k` mesas. No hay límite de sillas por mesa.
- Pregunta: ¿existe un reparto en el que ninguna pareja enfadada coincida?

Formalmente es la k-coloración de un grafo: invitados = nodos, parejas enfadadas = aristas, mesas = colores.
Con k = 2 está en P (comprobar si el grafo es bipartito). Con k ≥ 3 es NP-completo.

## Idioma

Este documento está en español, pero **todo lo que produzcas va en inglés**:

- Interfaz: etiquetas, botones, mensajes, textos de ayuda, ejes de la gráfica, cabeceras de los CSV, título de la página.
- Código: nombres de archivos y carpetas, tipos, funciones, variables, valores de los eventos, parámetros de la URL, claves de los JSON.
- Comentarios, nombres y descripciones de los tests, mensajes de commit, README y `DECISIONS.md`.

No debe quedar ningún identificador ni texto en español en el repositorio, salvo este `SPEC.md` y el archivo de traducción al español de la interfaz (`src/i18n/es.ts`, ver "Interfaz en inglés y español").

### Glosario

Usa siempre estos términos, tanto en pantalla como en el código:

| En este documento | En inglés |
|---|---|
| Boda | Wedding |
| Invitado / invitados | Guest / guests |
| Pareja enfadada / parejas enfadadas (dos invitados enfadados) | Feuding pair / feuding pairs (en el código: `Feud`, `feuds`) |
| Mesa / mesas | Table / tables |
| Reparto | Seating plan |
| Salón | Hall |
| Nueva boda | New wedding |
| Dificultad: fácil / difícil / imposible | Difficulty: easy / hard / impossible |
| Semilla | Seed |
| Propagación (solo 2 mesas) | Propagation (2 tables only) |
| Retroceso | Backtracking |
| Heurística | Heuristic |
| Modo manual | Manual mode |
| Comprobar | Check (en código: `verify`) |
| Reproducir / pausa / paso a paso / reiniciar | Play / Pause / Step / Reset |
| Velocidad | Speed |
| Resolver sin animar | Solve without animation |
| Veces sentado / veces deshecho | Seatings / Undos |
| Hay reparto | Seating plan found |
| No hay reparto | No seating plan exists |
| Límite alcanzado | Step limit reached |
| Repartos posibles | Possible seating plans |
| Experimento | Experiment |
| Barra de tiempo | Timeline |
| Copiar enlace | Copy link |
| Importar / exportar | Import / Export |
| Vista espectral | Spectral view |
| Laplaciana | Laplacian |
| Autovalor / autovector | Eigenvalue / eigenvector |
| Valor de Fiedler | Fiedler value |
| Corte espectral | Spectral cut |
| Componentes conexas | Connected components |
| Cota inferior | Lower bound |
| Orden espectral | Spectral ordering |
| Difusión de calor | Heat diffusion |
| Flujo de gradiente (continuo) | Gradient flow (continuous) |
| Energía | Energy |
| Mínimo local (frustrado) | (Frustrated) local minimum |
| Convergido | Converged |
| Atascado | Stuck |
| Continuo | Continuous |

## Interfaz en inglés y español

### Alcance

- Solo se traduce el texto visible por el usuario. El código, los identificadores, los nombres de archivo, los comentarios, los tests, los mensajes de commit, el README y `DECISIONS.md` siguen en inglés.
- La regla "ningún texto en otro idioma que no sea inglés en el repositorio" tiene una única excepción: el archivo de traducción al español.

### Implementación

Sin librería de i18n.

- `src/i18n/en.ts` y `src/i18n/es.ts`: diccionarios planos con las mismas claves. `en.ts` define el tipo de las claves; `es.ts` debe cumplirlo, de modo que una clave que falte es un error de TypeScript.
- `src/i18n/index.ts`: una pequeña función `t(key, params?)` con interpolación de marcadores `{name}`, y un contexto/hook de React para el idioma actual.
- Ningún texto visible escrito a mano en los componentes. Incluye aria-labels, títulos, tooltips, etiquetas de ejes y leyendas de la gráfica, mensajes de error, los textos de O grande y el `<title>` de la página.
- Los algoritmos exponen claves de traducción, no texto: `nameKey`, `descriptionKey`, `complexity.explanationKey`. La interfaz `Algorithm` y `TEMPLATE.ts` se actualizan en consecuencia. La notación O grande ("O(n + m)") no se traduce.
- Los números se formatean con `Intl.NumberFormat` según el idioma (1,204,551 en inglés; 1.204.551 en español).
- Los nombres de la lista fija de invitados son iguales en los dos idiomas. Más allá de la lista: "Guest 31" / "Invitado 31".

### Elección del idioma

- Un selector EN / ES visible en la cabecera.
- Idioma inicial, por este orden: parámetro `lang` de la URL, la elección guardada en localStorage (acceso envuelto en try/catch) y el idioma del navegador (español si empieza por "es"; si no, inglés).
- `lang` forma parte del enlace compartible, así que un enlace copiado se abre en el idioma de quien lo envía.
- Cambiar de idioma no reinicia la boda, la ejecución, los contadores ni la posición de la barra de tiempo.
- El atributo `lang` de `<html>` se ajusta al idioma.

### Lo que NO se traduce, para que archivos y enlaces sigan siendo intercambiables

- Nombres y valores de los parámetros de la URL (`difficulty=hard`, ids de algoritmos, valores de resultado).
- Claves JSON, cabeceras y valores de los CSV, archivos DIMACS `.col`.
- Tipos de evento y códigos de resultado en el código (`'seat'`, `'unseat'`, `'found'`, `'none'`, `'limit'`).

### Terminología en español

En `es.ts` se usan de forma coherente los términos de la columna izquierda del glosario de este documento (Boda, Invitado, Pareja enfadada, Mesa, Reparto, Salón, etc.).

## Stack

- Vite + React + TypeScript. Sin librerías de UI, de grafos ni de gráficas.
- Dibujo con SVG hecho a mano.
- Tipografía STIX Two Text alojada en el propio proyecto (licencia OFL); no es una dependencia npm.
- Tests con Vitest.

## Estructura

```
src/
  model/
    types.ts          Guest, Feud, Wedding, SeatingPlan
    generator.ts      bodas aleatorias con semilla
    random.ts         PRNG con semilla (mulberry32)
    format.ts         importar y exportar bodas (JSON y DIMACS .col)
    urlState.ts       estado de la aplicación <-> parámetros de la URL
    searchSpace.ts    kⁿ con BigInt y su formato
    spectral.ts       Laplaciana, método de Jacobi, componentes, valor de Fiedler, cota de Hoffman, calor
    errors.ts         errores con clave de traducción
  algorithms/
    verify.ts         verificador
    twoTables.ts      propagación en cadena (BFS)
    backtracking.ts   backtracking para k mesas
    divideAndConquer.ts  divide y vencerás: grupos independientes e invitado puente
    spectralOrdering.ts  retroceso que ramifica en el orden del vector de Fiedler
    gradientFlow.ts   flujo de gradiente continuo sobre el símplex (puede quedar atascado)
    chromatic.ts      número mínimo de mesas (cuando se puede calcular con un presupuesto de pasos)
    events.ts         tipos de evento que emiten los algoritmos
    registry.ts       lista de algoritmos disponibles
    TEMPLATE.ts       ejemplo mínimo comentado para añadir un algoritmo
    complexity.ts     cotas de referencia y aritmética de la notación O grande
    runner.ts         ejecutar un algoritmo hasta el final (tests y Experimento)
  player/
    player.ts         aplica eventos al estado; registro de eventos; avanzar y retroceder
  ui/
    Hall.tsx          grafo en SVG
    Controls.tsx
    Counters.tsx
    Timeline.tsx      barra para arrastrar por el registro de eventos
    Experiment.tsx    controles del Experimento
    ExperimentChart.tsx  gráfica de pasos frente a n sobre papel semilogarítmico
    LogRuler.tsx      regla logarítmica de pasos frente a la cota
    SpectralPanel.tsx vista espectral: componentes, valor de Fiedler, cota de Hoffman, corte y calor
    notation.ts       notación matemática: cursivas, superíndices, texto plano
    RichText.tsx      texto traducido con **negrita** y $fórmulas$
  experiment/         ejecución del Experimento, ajustes y Web Worker
  i18n/               en.ts, es.ts, t() y el contexto de idioma
  assets/fonts/       STIX Two Text (licencia OFL)
  App.tsx
```

Los algoritmos son funciones puras, sin dependencias de React.

## Arquitectura

Tres capas que solo se comunican por la lista de eventos:

1. **Núcleo** (`model/`, `algorithms/`): TypeScript puro. Los algoritmos no dibujan; emiten eventos.
2. **Reproductor** (`player/`): consume eventos, mantiene el estado del salón y los contadores, y guarda los eventos en un registro para poder ir hacia atrás. El registro se limita a 300.000 eventos; superado ese número se sigue contando pero ya no se puede retroceder más allá del límite, y la interfaz lo indica.
3. **Vista** (`ui/`): pinta el estado. No conoce los algoritmos.

### Algoritmos enchufables

Todo algoritmo cumple esta interfaz y se da de alta en `registry.ts`:

```ts
interface Algorithm {
  id: string;                   // estable; se usa en la URL
  nameKey: string;              // clave de traducción del nombre del selector
  descriptionKey: string;       // clave de traducción de la descripción
  supports(k: number): boolean; // p. ej. la propagación solo admite k = 2
  usesHeuristic?: boolean;      // si la casilla de heurística le afecta
  complexity: Complexity;       // ver abajo
  setupCost?(wedding: Wedding): number; // trabajo previo único que no son pasos (p. ej. rotaciones de Jacobi)
  oneSided?: boolean;           // puede terminar en 'stuck': solo su 'found' es fiable
  usesStepSize?: boolean;       // si el paso de integración dt le afecta
  run(wedding: Wedding, k: number, options?: { heuristic?: boolean; stepLimit?: number; stepSize?: number }): Generator<SolverEvent>;
}
```

Además, todo algoritmo declara su coste (campo obligatorio, también en `TEMPLATE.ts`):

```ts
complexity: {
  notation: string;            // p. ej. "O(n + m)", "O(k^n)"
  kind: 'polynomial' | 'exponential';
  explanationKey: string;      // clave de traducción de una frase llana: por qué esta cota
  evaluate(n: number, m: number, k: number): bigint; // la cota para esta instancia
}
```

Para un método experimental sin cota demostrada: notación `"unknown"`, tipo `'exponential'`, la explicación lo dice y la interfaz muestra "no proven bound".

Añadir un método nuevo consiste en crear un archivo en `algorithms/` y una línea en `registry.ts`. El selector, la animación, los contadores y el Experimento lo recogen sin más cambios.

El veredicto de cualquier algoritmo se valida siempre con `verify.ts`, que es independiente: si un algoritmo dice que hay reparto y el reparto no pasa la comprobación, la interfaz muestra un error visible. Así un método nuevo no puede dar un resultado falso sin que se note.

## Algoritmos

Los algoritmos de búsqueda son **generadores** (`function*`) que emiten un evento por paso, para poder animarlos y contarlos:

```ts
type SolverEvent =
  | { type: 'seat'; guest: number; table: number }
  | { type: 'unseat'; guest: number }                // deshacer
  | { type: 'conflict'; a: number; b: number }
  | { type: 'split'; groups: number[][] }            // los invitados sin sentar forman grupos independientes
  | { type: 'enterGroup'; index: number }            // empieza a resolverse el grupo `index` de la división activa
  | { type: 'leaveGroup'; solved: boolean }          // termina ese grupo, con o sin éxito
  | { type: 'join' }                                 // termina la división activa
  | { type: 'bridge'; guest: number }                // invitado puente elegido para romper un grupo
  | { type: 'flow'; energy: number; conflicts: number; distribution: Uint8Array } // un paso de integración
  | { type: 'converged'; conflicts: number }         // el flujo se ha parado con choques: mínimo local frustrado
  | { type: 'done'; result: 'found' | 'none' | 'limit' | 'stuck' };
```

Los eventos de división (`split`, `enterGroup`, `leaveGroup`, `join`, `bridge`) son opcionales: solo los emite el método que divide. `flow` y `converged` solo los emite el flujo de gradiente.

El resultado `stuck` ("Stuck" / "Atascado") es distinto de `none`: significa que un método no exacto se ha parado sin reparto, y **no dice nada** sobre si existe uno. Nunca se muestra como "No hay reparto". El reproductor los aplica y los deshace en la barra de tiempo, e **ignora sin fallar** cualquier tipo de evento que no conozca. Todos los eventos menos `done` cuentan como pasos y para el límite de pasos.

### 1. Comprobar (`verify.ts`)

Recibe una boda y un reparto completo. Recorre la lista de parejas enfadadas una vez y devuelve las que comparten mesa. Coste O(m), con m = número de parejas enfadadas.

### 2. Dos mesas (`twoTables.ts`)

Solo para k = 2. Para cada invitado sin sentar: se sienta en la mesa 1, sus enemigos van a la 2, los enemigos de estos a la 1, y así en cadena (BFS). Si alguien ya sentado queda en la misma mesa que un enemigo, emite `conflict` y termina con `none`. Nunca deshace. Coste O(n + m).

### 3. Retroceso (`backtracking.ts`)

Para cualquier k. Recorre los invitados en orden; a cada uno le prueba las mesas 1..k que no choquen con enemigos ya sentados. Si ninguna vale, emite `unseat` sobre el anterior y prueba su siguiente mesa.

- Rompe la simetría: el primer invitado va siempre a la mesa 1.
- Opción activable: elegir primero al invitado con menos mesas disponibles (heurística DSATUR). Sirve para enseñar que una heurística mejora mucho los casos normales pero no elimina la explosión.
- Límite de seguridad configurable (por defecto 5.000.000 de eventos); al alcanzarlo emite `done` con `limit`.

### 4. Divide y vencerás (`divideAndConquer.ts`)

Id `divideAndConquer`; nombre "Divide and conquer" / "Divide y vencerás". Idea: cuando los invitados que quedan sin sentar forman grupos sin parejas enfadadas entre ellos, cada grupo es una boda independiente y se resuelve por separado; los costes se suman en lugar de multiplicarse.

`solve(invitados sin sentar, reparto actual)`:

1. Si un invitado no tiene ninguna mesa libre, la rama falla.
2. Si un invitado tiene exactamente una mesa libre, se le sienta (movimiento forzado) y se sigue.
3. Se calculan las componentes conexas del grafo de enfados restringido a los invitados sin sentar. Los sentados no conectan nada: solo limitan las mesas de sus enemigos sin sentar.
4. Si hay más de una componente, se emite `split` y cada una se resuelve por separado, de menor a mayor (`enterGroup` … `leaveGroup`). Si una falla, falla toda la rama, sin reintentar las demás con otros repartos, porque dado el reparto actual son independientes. Al terminar se emite `join`.
5. Si hay una sola componente, se elige el **invitado puente** (`bridge`): el que mejor la rompe. Se prefiere un punto de articulación que deje la división más equilibrada (el trozo mayor lo más pequeño posible); si no hay ninguno, el invitado con más enemigos sin sentar, y a igualdad, el de menos mesas libres. Se prueba cada mesa libre para él y se recurre.

Requisitos:

- Ruptura de simetría solo donde es correcta: una componente sin enemigos sentados puede fijar su invitado puente a la mesa 1.
- Respeta el límite de pasos como los demás.
- Cuando una rama falla, emite `unseat` de todo lo sentado dentro de ella, de modo que reproducir los eventos siempre coincide con el estado real.
- Coste: notación `O(k^n)`, tipo exponencial. La explicación dice con honestidad que no hay demostrada una cota mejor en el peor caso para este método en general, y que se vuelve rápido cuando la boda se rompe en grupos pequeños independientes.

### 5. Orden espectral (`spectralOrdering.ts`)

Id `spectralOrdering`; nombre "Spectral ordering" / "Orden espectral". Es el mismo retroceso (misma maquinaria, mismos eventos, misma ruptura de simetría y mismo límite de pasos), pero recorre a los invitados ordenados por su entrada en el vector de Fiedler (de menor a mayor; a igualdad, por índice), de modo que los invitados cercanos en el grafo se deciden seguidos.

- La casilla de heurística sigue funcionando como interruptor de ablación: con ella activa se usa DSATUR y el orden espectral solo desempata.
- La descomposición espectral se calcula una vez antes del primer evento. Ese trabajo no son pasos: no cuenta para los contadores ni para el límite. Se declara aparte con `setupCost` (número de rotaciones de Jacobi).
- Coste: `O(k^n)`, exponencial. La explicación dice que el orden es una heurística sin ganancia demostrada en el peor caso.
- Da los mismos veredictos que el retroceso en todas las pruebas cruzadas.

### 6. Flujo de gradiente (`gradientFlow.ts`)

Id `gradientFlow`; nombre "Gradient flow (continuous)" / "Flujo de gradiente (continuo)". Es un método **continuo**: en lugar de buscar paso a paso, fluye cuesta abajo por una ecuación diferencial hacia un reparto. Sirve para enseñar dónde se atascan los métodos continuos.

- Estado: cada invitado i tiene un vector de probabilidades p_i sobre las k mesas (k números ≥ 0 que suman 1), un punto del símplex. Se empieza cerca del reparto uniforme con un pequeño ruido del PRNG con semilla (mulberry32); la semilla se deriva de la propia boda, así que la misma boda da siempre el mismo recorrido.
- Energía: E = Σ sobre las parejas enfadadas (i, j) de p_i · p_j. Vale 0 exactamente cuando cada pareja enfadada está en mesas disjuntas.
- Dinámica: gradiente exponenciado (dinámica del replicador / softmax), p_i,t ← p_i,t · e^(−dt · ∂E/∂p_i,t) y renormalizar; con ∂E/∂p_i,t = Σ_{j vecino de i} p_j,t. Paso dt fijo, configurable (por defecto 0,5; parámetro `dt` en la URL si no es el de por defecto). Las probabilidades no bajan de 10⁻¹², para que un invitado pueda salir de una mesa si otra es mejor.
- Lectura: en cada paso, el reparto duro es el argmax de cada invitado; se comprueba con `verify.ts`.
  - Sin choques: termina con `found` en ese paso.
  - Si la energía apenas cambia (|ΔE| < 10⁻⁶ durante 25 pasos seguidos) y ningún invitado tiene una mesa estrictamente mejor que su argmax (mínimo local en el sentido de un solo invitado), pero quedan choques: emite `converged { conflicts }` y termina con `stuck` (mínimo local frustrado).
  - Respeta el límite de pasos (`limit`).
- Eventos: `seat` para cada invitado cuyo argmax cambia (así el salón se anima) y un evento `flow` por paso de integración con la energía, los choques del reparto duro y las distribuciones cuantizadas a bytes (para dibujarlas y para volver atrás en la barra de tiempo). Todos cuentan como pasos.
- Coste: notación `unknown`, tipo exponencial. La explicación, honesta: es una relajación continua sin garantía; encuentra reparto en bodas fáciles pero puede quedarse en un mínimo local frustrado en las difíciles, y obligarlo a acertar siempre trasladaría el coste exponencial a la longitud de la trayectoria o al tamaño del paso. **No es un procedimiento de decisión**: `stuck` nunca significa "no hay reparto".
- Encuadre obligatorio en todos los sitios donde se muestra: solo es fiable cuando devuelve un reparto verificado; un `stuck` no dice nada sobre si existe un reparto, y la dirección negativa hay que comprobarla siempre con un método exacto.

## Generador de bodas

- Parámetros: `n`, grado medio (parejas enfadadas por invitado), semilla.
- Mismos parámetros y misma semilla producen siempre la misma boda.
- Tres ajustes de dificultad para k = 3:
  - **easy**: grado medio 2.
  - **hard**: grado medio 4,7. Cerca de este valor los grafos aleatorios pasan de ser casi siempre 3-coloreables a casi nunca, y es donde el retroceso más sufre.
  - **impossible**: grado medio 7.
- Nombres: lista fija de 30 nombres cortos en orden alfabético (Ana, Ben, Carla, Dan…); a partir del final de la lista, "Guest 31", etc.
- **Estructura** (`structure`), por defecto `random`, de modo que todo enlace y semilla anteriores siguen produciendo exactamente la misma boda:
  - `random` (aleatoria): el comportamiento de siempre.
  - `clustered` (en grupos): varios grupos de invitados con muchos enfados dentro de cada grupo y solo unas pocas parejas enfadadas entre grupos. Parámetros con valores por defecto: número de grupos (`max(2, round(n / 8))`) y número de puentes entre grupos (igual al número de grupos). Los invitados de un mismo grupo tienen índices consecutivos. La dificultad fija el grado medio, como en `random`.
  - `tree` (en árbol): los enfados forman un árbol aleatorio más unas pocas parejas extra. Para que sigan siendo pocas, la dificultad fija el número de parejas extra, `round((d − 2) · n / 10)` (0 en easy), en lugar del grado medio.
- Exportar, importar y DIMACS `.col` no cambian: la estructura solo afecta a cómo se genera la boda.

## Coste en notación O grande

En todo el documento, n = invitados, m = parejas enfadadas, k = mesas. Una pequeña leyenda con estas tres definiciones está siempre visible en la página.

### Valores de referencia

- Comprobar un reparto: O(m), polinómico.
- Propagación, 2 mesas: O(n + m), polinómico.
- Retroceso, k mesas: O(k^n) en el peor caso, exponencial.
- Divide y vencerás, k mesas: O(k^n) en el peor caso, exponencial; no hay cota mejor demostrada en general.
- Orden espectral, k mesas: O(k^n) en el peor caso, exponencial; el orden es una heurística.
- Flujo de gradiente: sin cota ("unknown"), exponencial; no decide, puede quedar atascado.
- Descomposición espectral (método de Jacobi): O(n³) operaciones por barrido; polinómica.
- Probar todos los repartos: k^n repartos, exponencial.

### Dónde aparece

- **Selector de método**: cada método muestra su notación, una etiqueta "polynomial" o "exponential" y la frase de explicación.
- **Contadores**: junto al número de pasos en vivo, la cota evaluada para la boda actual con la aritmética visible. Ejemplos:
  - Steps: 87 · bound O(n + m) = 40 + 94 = 134
  - Steps: 1,204,551 · worst case O(kⁿ) = 3⁴⁰ ≈ 1.22 × 10¹⁹

  Para todas las cotas, polinómicas y exponenciales, se muestran los dos números (pasos y cota) y debajo una **regla logarítmica**: una franja de papel semilogarítmico de 10⁰ a la década de la cota, con los pasos dados como barra negra (con su valor al final) y la cota como marca roja, y un pie de una línea que lo explica. Al ser logarítmica sirve también para cotas exponenciales, donde una barra lineal marcaría siempre 0 %.
- **Modo manual**: tras cada comprobación, "Checked 94 feuding pairs · O(m)".
- **Deslizador de invitados**: al cambiar n, cómo cambia cada cota, p. ej. "n 40 → 41: O(n + m) grows by 3 steps; O(3ⁿ) triples". Mientras no se cambia n, la línea muestra la vista previa de n → n + 1.
- **Gráfica del Experimento**: cada serie lleva su notación en la leyenda. Se muestra el crecimiento medido: un ajuste lineal "≈ a·n" para la serie de 2 mesas y un ajuste exponencial en escala logarítmica "≈ c · bⁿ" para la de 3 mesas, con b a dos decimales. La página indica que se miden sobre bodas difíciles aleatorias y que la O grande es una cota superior del peor caso, así que los recuentos medidos suelen quedar muy por debajo.
- **Nota desplegable** "What does O(…) mean?", de tres o cuatro frases: la notación describe cómo crece el número de pasos al crecer la boda, ignorando factores constantes, y la separación polinómico/exponencial es el objeto de la demo.
- No añadir O grande donde no aporta: botones, importar/exportar, barra de tiempo.

## Diseño visual

La referencia completa está en `DESIGN.md` y en el contrato de dirección de `.impeccable/surfaces/`. En resumen:

- **Dirección "papel semilogarítmico"**: hoja blanca fría, tinta negra, rayado verde solo donde hay datos (regla logarítmica, cuadrícula de la gráfica, títulos de sección) y rojo reservado para los choques y lo exponencial. Esquinas rectas, filetes de 1 px, sin tarjetas ni sombras, sin decorado de pizarra ni de papel antiguo.
- **Tipografía**: STIX Two Text en toda la página; variables en cursiva, etiquetas en versalitas, cifras tabulares.
- **Notación matemática**: los exponentes son superíndices reales (kⁿ, 3⁴⁰, 10¹⁹), nunca `k^n`. En los textos traducidos las fórmulas se marcan con `$…$`, como en LaTeX; donde no cabe formato (opciones de un desplegable, tooltips, aria-label, título de la pestaña) se usan superíndices Unicode (O(kⁿ)).
- **Gráfica del Experimento** sobre rayado semilogarítmico real (líneas en 2…9 de cada década), donde una exponencial es una recta.
- **Distribución**: tres columnas; los controles de reproducción quedan en la primera pantalla; en pantallas anchas el salón y los contadores se quedan fijos al desplazar; en el móvil el orden es boda, salón, reproducción, modo manual, contadores, método y compartir.

## Pantalla

Una sola página con tres zonas.

### Salón (centro)

- Invitados colocados en círculo, como nodos SVG con su nombre.
- Color de relleno según la mesa; gris si aún no está sentado. Además del color, cada nodo muestra el número de mesa (no depender solo del color).
- Parejas enfadadas como líneas finas; en rojo y más gruesas cuando los dos extremos comparten mesa.
- **Divisiones**: mientras hay una división activa, cada grupo independiente se rodea con un contorno propio, se marca con una letra (A, B, C…) y un trazo distinto, y debajo del salón se listan los grupos y el que se está resolviendo. El invitado puente actual lleva una marca propia (un rombo). No se depende solo del color.
- **Flujo de gradiente**: opcionalmente (casilla, activada por defecto) cada invitado se dibuja como un pequeño círculo dividido en k sectores, uno por mesa, de tamaño proporcional a su probabilidad, que se vuelve un círculo lleno del color de la mesa cuando el argmax domina. El número de la mesa argmax sigue dentro del nodo (con un halo para leerse sobre los sectores) y la etiqueta accesible da la probabilidad, así que no se depende solo del color.
- **Modo manual**: clic en un invitado lo pasa a la mesa siguiente. El verificador se ejecuta tras cada clic y marca los conflictos. Así se experimenta que comprobar es inmediato y encontrar no.

### Controles (lateral)

- Invitados `n`: deslizador de 4 a 60.
- Mesas `k`: 2, 3 o 4.
- Dificultad: easy / hard / impossible.
- Estructura: random / clustered / tree.
- Semilla y botón de nueva boda.
- Método: propagación (solo 2 mesas) o retroceso; casilla para la heurística.
- Reproducir, pausa, paso a paso, velocidad, reiniciar.
- Botón de resolver sin animar (ejecuta hasta el final y muestra solo los contadores).

### Contadores (lateral o pie)

- Invitados sentados ahora mismo.
- Veces que se ha sentado a alguien.
- Veces que se ha deshecho.
- Tiempo transcurrido.
- Resultado: hay reparto, no hay reparto o límite alcanzado.
- Texto fijo con el tamaño del espacio de búsqueda: repartos posibles = kⁿ (con BigInt y notación científica si es grande).
- La cota del método con su aritmética y la regla logarítmica (ver "Coste en notación O grande").
- Solo para métodos que emiten divisiones: divisiones, mayor grupo resuelto y profundidad de recursión actual (número de grupos independientes anidados abiertos).
- Solo para el flujo de gradiente: energía actual, choques del reparto duro, pasos de integración y estado (en movimiento / convergido). Una línea en los dos idiomas: es una ecuación diferencial (dp/dt cuesta abajo en una energía) cuya solución lleva el número e; rueda hasta el fondo en las bodas fáciles y puede quedar atrapada en las difíciles; con un enlace a la difusión de calor de la vista espectral, la otra herramienta continua. Con resultado `stuck`, una nota recuerda que eso no dice si hay reparto y ofrece comprobarlo con el retroceso.
- El resultado `stuck` lleva su propia etiqueta ("Stuck" / "Atascado"), con un estilo distinto del de "No hay reparto".
- Debajo, cuando ha habido una división, una línea que explica la ganancia con la aritmética a la vista, p. ej. "3 independent groups of 7, 8 and 9 guests: 3⁷ + 3⁸ + 3⁹ ≈ 2.95 × 10⁴ instead of 3²⁴ ≈ 2.82 × 10¹¹". Se usa la división exterior activa o, si no hay ninguna, la última.

### Experimento (pestaña o sección inferior)

- Para n = 6, 8, 10 … hasta un máximo elegible, genera varias bodas difíciles por tamaño (por defecto 10) y cuenta los eventos de:
  - propagación con 2 mesas,
  - retroceso con 3 mesas.
- Dibuja las medianas en una gráfica SVG: eje X = n, eje Y = pasos, con interruptor de escala lineal / logarítmica.
- En escala logarítmica la curva de 3 mesas debe verse como una recta ascendente y la de 2 mesas casi plana.
- Se ejecuta en un Web Worker para no bloquear la página; muestra progreso y permite cancelar.
- El usuario elige qué algoritmos comparar (cualquier par algoritmo y mesas que el algoritmo admita, incluido el orden espectral) y la estructura de las bodas. El trabajo previo de un método (`setupCost`, p. ej. las rotaciones de Jacobi del orden espectral) se cuenta aparte, nunca en los pasos ni en el ajuste; la página explica cómo se cuenta y muestra su mediana. Una serie por algoritmo, cada una con su ajuste y su b. Los valores por defecto reproducen la gráfica de siempre: propagación con 2 mesas y retroceso con 3, bodas `random`.
- **Métodos que pueden quedar atascados** (`oneSided`, el flujo de gradiente): no tienen un b con sentido, así que no entran en la gráfica de pasos ni en los ajustes. Para ellos se dibuja, frente a n (o frente al grado medio), la fracción de ejecuciones que llegan a un reparto verificado, la que se atasca y la que alcanza el límite, y una tabla con la mediana de pasos hasta terminar entre las que terminan. Cada `found` pasa por `verify` y **cada** `stuck` se comprueba con un método exacto (retroceso con DSATUR dentro del límite de pasos): la página y el CSV dicen cuántas bodas "atascadas" sí tenían reparto (fallos del método continuo en bodas resolubles), cuántas no lo tenían y cuántas quedaron sin decidir.
- **Barrido de dificultad**: además del barrido por tamaño, el Experimento puede barrer el grado medio d = 2; 2,25; 2,5; …; 7 con n fijo (el máximo elegido). Así se ve el pico de dificultad cerca de d ≈ 4,7: los pasos del retroceso y la fracción de atascos del flujo de gradiente suben ahí. En este modo no hay ajustes de crecimiento. Para cada método exacto la página dice dónde está el pico (el d con la mediana más alta; si varias medianas están cortadas por el límite, el intervalo de d cortado) y lo empinada que es la subida a cada lado (cociente entre la mediana del pico y la de d − 1 y d + 1; con «≥» si alguna está cortada). Si la ejecución anterior fue el mismo barrido con otro n, también muestra el pico de entonces, para ver cómo se afila al crecer n.

#### Prueba de esfuerzo: bodas grandes y el muro

- **Rango**: el usuario elige el n mínimo, el n máximo (hasta **400**, solo en el Experimento; el salón sigue limitado a 60 invitados), el paso entre tamaños (1–50), las bodas por tamaño (1–100), el límite de pasos (hasta 10⁸) y el grado medio del barrido por tamaño (por defecto 4,7, el de las bodas difíciles), para poder medir en el pico.
- **Retroceso con y sin DSATUR como series separadas**: cada método que admite la heurística aparece dos veces en la lista de series («… + DSATUR»), así que se comparan sobre las mismas bodas en una sola ejecución. Sustituye a la casilla global de la heurística.
- **Métodos con tope de tamaño**: un método puede declarar `maxGuests`. El orden espectral declara 120 (`SPECTRAL_MAX_GUESTS`): por encima no se ejecuta (no se cae a otro orden) y la página dice "no se ejecuta por encima de n = 120".
- **Parar tras el muro** (opción, activada por defecto): cuando la mediana de un método queda cortada por el límite en dos tamaños seguidos, ese método deja de ejecutarse en los tamaños mayores, que solo repetirían el límite. Las ejecuciones saltadas no aparecen en el CSV y la cabecera lo dice.
- **Progreso y tiempo restante**: tras terminar el primer tamaño, la página da una estimación aproximada del tiempo restante (tiempo por ejecución del último tamaño terminado por las ejecuciones que quedan), marcada como aproximada. Cancelar sigue parando el Worker en el acto.
- **El muro**: para cada método exacto, el muro es el **menor n en el que la mediana alcanza el límite de pasos**. En la gráfica se marca con una línea vertical del color de la serie, y el límite de pasos con una línea horizontal. El ajuste de b usa solo los tamaños por debajo del muro y muestra ese rango junto a b (n = desde … hasta, número de tamaños).
- **El flujo de gradiente** sigue fuera de la gráfica de pasos: se informa por fracción de atascos y repartos no encontrados.

#### El muro, dicho claramente

- Una línea por método, en los dos idiomas: «termina hasta n ≈ X con este límite de pasos; a partir de ahí la mediana se corta», con el límite escrito. Se muestran juntas en una tabla ordenada de quien llega más lejos a quien menos (método, termina hasta, primer n cortado, b y su rango).
- Una advertencia visible junto a la tabla: es el límite elegido, no una demostración; un límite mayor mueve el muro un poco, nunca lo quita. Un b ajustado en un rango pequeño no predice n mayores, y una curva que parece plana no prueba coste polinómico.
- Para cada método con ajuste exponencial, lo que movería el muro un límite 10 veces mayor si el ajuste se mantuviera: Δn ≈ ln 10 / ln b invitados.
- Si la ejecución anterior fue igual salvo el límite de pasos, la página compara los muros medidos con los dos límites (medido con el retroceso simple: «con 5 000 000 pasos el muro estaba en n = 40; con 50 000 000, en n = 48: 10 veces más pasos, 8 invitados más»).

#### Negativos comprobados a escala

- Cada veredicto `none` de un método exacto se comprueba (opción activada por defecto) con un segundo método exacto **de código independiente**, con el mismo límite de pasos: los veredictos de la familia del retroceso (retroceso con o sin DSATUR, orden espectral, propagación) con divide y vencerás, y los de divide y vencerás con el retroceso con DSATUR. Si otra serie de la misma ejecución ya resolvió esa boda con el método comprobador, se reutiliza su veredicto.
- La página dice cuántos negativos se comprobaron y coincidieron, cuántos no se pudieron comprobar (el comprobador alcanzó el límite) y cuántos discrepan. Un desacuerdo (un `none` frente a un reparto que pasa `verify`) se muestra como error con n, semilla, d, método y, si n ≤ 60, el enlace a la boda.
- CSV: columna `negative_check` (`found`, `none` o `limit` del comprobador; vacía si no aplica).
- **Ejecuciones que alcanzan el límite de pasos**: cuentan en la mediana con el valor del límite (cota inferior). Si la propia mediana depende de una ejecución cortada, el punto se dibuja hueco y ese tamaño no entra en el ajuste, para no sesgarlo hacia abajo. Cada ajuste indica cuántos tamaños usó y el mayor n incluido; con menos de 4 tamaños válidos no se dibuja ajuste y se explica el motivo.

## Vista espectral

Un panel plegable "Spectral view" / "Vista espectral", cerrado por defecto, bajo el salón. Todo lo que muestra se calcula en tiempo polinómico a partir de la boda, sin dependencias.

### Cálculo (`model/spectral.ts`)

- Laplaciana densa y simétrica L = D − A (grados menos adyacencia); n ≤ 60, así que una matriz densa basta.
- Método de autovalores de Jacobi para matrices simétricas (barridos cíclicos con rotaciones), con tolerancia relativa y un máximo de barridos; devuelve todos los autovalores (ordenados) y autovectores, y cuenta barridos y rotaciones.
- Se derivan:
  - la multiplicidad del autovalor 0 (dentro de la tolerancia), que es el número de componentes conexas;
  - el valor de Fiedler λ₂ (segundo autovalor más pequeño de L) y su autovector; λ₂ = 0 si y solo si la boda no es conexa;
  - la cota inferior de Hoffman sobre el número de mesas, con los autovalores extremos de la matriz de adyacencia: ⌈1 + λ_max / (−λ_min)⌉. Se protege la división (sin parejas enfadadas, la cota es 1) y el redondeo (un valor a menos de 10⁻⁹ de un entero se toma como ese entero, para no superar nunca el mínimo real por error de redondeo).
- El mínimo real de mesas (número cromático) se muestra solo "cuando se conoce": se prueba el retroceso con heurística para k = 1, 2, 3… con un presupuesto de pasos por k; si alguno agota el presupuesto, el mínimo se da como desconocido.

### Panel

- Componentes conexas (= multiplicidad del 0), valor de Fiedler y cota de Hoffman, junto a las k mesas elegidas y, cuando se conoce, el mínimo real. Si la cota de Hoffman supera k, el panel dice que k mesas no bastan.
- Coste de la descomposición: barridos y rotaciones de Jacobi.
- Colorear el salón por: mesas (por defecto), **corte espectral** o **calor**.
  - Corte espectral: cada invitado se pinta con uno de dos tonos según el signo de su entrada en el vector de Fiedler y lleva el signo (+, −) dentro del nodo, así que no depende solo del color; las parejas enfadadas que cruzan el corte se dibujan discontinuas, y un pie cuenta invitados de cada lado y parejas que cruzan.
  - Calor: ver abajo.
- Una línea, en los dos idiomas: son cotas y pistas en tiempo polinómico, no la respuesta exacta; hay grafos coespectrales (mismo espectro) con distinto número cromático, así que el espectro no determina si hay reparto.
- Una nota desplegable "Lovász theta", solo texto: el refuerzo natural es la función theta de Lovász, una cota calculada con programación semidefinida que queda entre el número de clique y el número cromático y es exacta en los grafos perfectos; la demo no la calcula porque un resolvedor SDP queda fuera de alcance.
- Sigue `DESIGN.md`: notación matemática real (λ₂, ⌈…⌉), filetes y tipografía de la página, sin depender solo del color.

### Difusión de calor

- Calor sobre el grafo de enfados: x(t) = e^{−tL} x(0), calculado en la base de autovectores (cada modo de autovalor λ decae como e^{−λt}); no hace falta otra librería de matrices.
- Con el coloreado por calor, un clic en un invitado deja en él una unidad de calor (fuera del modo manual). El botón de reproducir anima t creciente; un deslizador permite elegir t a mano.
- Cada invitado se pinta con una escala secuencial de `DESIGN.md` según su calor, estirada al rango actual dentro de la componente del invitado de origen; dentro del nodo se muestra el calor en porcentaje de la unidad.
- El panel muestra que el calor se equilibra por separado en cada componente (los modos de autovalor 0: cada invitado de la componente tiende a 1/|C|, los de otras componentes se quedan a 0) y que la última diferencia en desaparecer sigue el corte de Fiedler de esa componente: cuenta en cuántos invitados el signo de (calor − media) coincide con el corte (salvo intercambiar los lados).
- Un pie, en los dos idiomas: e^{−tL} reúne el número e, la Laplaciana y una ecuación diferencial en un solo objeto; se calcula en tiempo polinómico, así que como las demás herramientas espectrales da pistas, no el reparto exacto.
- La animación es opcional y nunca arranca sola. Con `prefers-reduced-motion`, reproducir salta al final sin animar.

### Enlace

- `spectral=1` abre el panel; `color=cut` o `color=heat` elige el coloreado; `heat` es el invitado de origen (índice desde 0) y `heatTime` el instante t. Solo se escriben cuando no tienen el valor por defecto.

## Demo compartible y reproducible

### Enlace que reproduce el caso

- Todo el estado relevante vive en la URL: `n`, `k`, `difficulty`, `structure` (solo si no es `random`), `seed`, `algorithm`, `heuristic`, `dt` (solo si no es el de por defecto), `lang`, el estado de la vista espectral (`spectral`, `color`, `heat`, `heatTime`, ver "Vista espectral") y, opcionalmente, el límite de pasos (`limit`, solo si no es el de por defecto) y la posición en el registro de eventos (`step`).
- Botón de copiar enlace. Abrir ese enlace en otra máquina muestra exactamente la misma boda y el mismo recorrido.
- Para bodas importadas (sin semilla), el enlace incluye la boda codificada en el fragmento `#` si cabe en 2.000 caracteres; si no, se avisa de que hay que compartir el archivo.

### Importar y exportar

- **Boda**: exportar e importar en JSON propio y en **DIMACS `.col`**, el formato estándar de coloración de grafos (`p edge n m` y una línea `e u v` por pareja enfadada, con nodos numerados desde 1). Permite contrastar los casos con solvers externos y cargar instancias de referencia publicadas.
- **Reparto**: exportar la solución encontrada en JSON.
- **Experimento**: exportar los resultados en CSV (`n, seed, algorithm, structure, events, undos, splits, setup, ms, result, capped, degree, iterations, cross_check, negative_check`) e incluir en la cabecera los parámetros usados y la versión de la aplicación. `capped` es `true` cuando la ejecución alcanzó el límite de pasos: sus `events` son una cota inferior, no un recuento terminado. `setup` es el trabajo previo único del método (rotaciones de Jacobi; 0 en los demás), que no está incluido en `events`; `ms` sí incluye su tiempo. `degree` es el grado medio de la boda, `iterations` los pasos de integración del flujo de gradiente (0 en los demás), `cross_check` el veredicto del método exacto sobre una ejecución `stuck` (`found`, `none` o `limit`; vacío si no aplica) y `negative_check` el del método exacto independiente sobre un `none`. Las series con DSATUR se llaman `<método>+dsatur k=<k>`.

### Despliegue estático

- `npm run build` genera en `dist/` un sitio estático sin servidor, que funciona servido desde cualquier subruta (`base: './'` en la configuración de Vite) y también en GitHub Pages.
- Incluir un workflow de GitHub Actions (`.github/workflows/pages.yml`) que construya y publique en GitHub Pages al hacer push a `main`. Debe ejecutar los tests antes de publicar.
- `npm run preview` sirve la versión construida para probarla en local.

### Repositorio

- Inicializar git con un `.gitignore` adecuado y commits por fases.
- `README.md` con: qué es, captura o descripción de la pantalla, cómo arrancarlo, cómo añadir un algoritmo propio, cómo reproducir un experimento, enlace a la demo publicada (https://ribes03.github.io/mesas-np/) y mención de que la interfaz está en inglés y en español.
- Licencia MIT.
- La versión de `package.json` se muestra en el pie de la página y en los CSV exportados.

### Qué demuestra la demo y qué no

Incluir en el README y en un texto breve de la propia página: que un algoritmo vaya rápido en los casos probados es una evidencia empírica, no una demostración. La aplicación sirve para enseñar un método y para que otros intenten romperlo con casos difíciles; una afirmación sobre su coste en el peor caso necesita una prueba matemática aparte.

## Criterios de aceptación

1. `npm install && npm run dev` arranca sin errores y la página carga en `http://localhost:5173`.
2. `npm test` pasa. Tests mínimos:
   - `verify` detecta conflictos y acepta repartos válidos.
   - `twoTables` y `backtracking` con k = 2 dan siempre el mismo veredicto en 200 bodas aleatorias.
   - Todo reparto que devuelve un algoritmo pasa `verify`.
   - `backtracking` responde `none` en un grupo de 4 invitados todos enfadados entre sí con k = 3.
   - El generador es determinista para una misma semilla.
3. Con n = 40, k = 2, la propagación termina al instante.
4. Con n = 40, k = 3, dificultad hard, el retroceso muestra muchos deshechos en al menos algunas semillas.
5. La animación no bloquea la interfaz; pausa y paso a paso responden.
6. `npm run build` termina sin errores de TypeScript.
7. La barra de tiempo permite retroceder y avanzar por el registro de eventos, y el salón refleja cada posición.
8. Copiar el enlace, abrirlo en una ventana privada y pulsar reproducir da los mismos contadores finales.
9. Exportar una boda a `.col`, importarla de nuevo y resolverla da el mismo veredicto. Hay tests de ida y vuelta para JSON y `.col`.
10. `npm run preview` sirve `dist/` correctamente, también copiando `dist/` a una subcarpeta.
11. Añadir un algoritmo siguiendo `TEMPLATE.ts` lo hace aparecer en el selector y en el Experimento sin tocar `ui/`.
12. No queda español en el repositorio fuera de `SPEC.md` y `src/i18n/es.ts`: ni en identificadores, ni en nombres de archivo, ni en textos de pantalla, ni en comentarios.
13. Todo método muestra su notación y su tipo; los contadores muestran la cota evaluada para la boda actual; el Experimento muestra el crecimiento ajustado de ambas series. Hay tests de `complexity.evaluate` en los algoritmos incluidos y de los dos ajustes.
14. La interfaz está disponible en inglés y en español: selector EN / ES en la cabecera, `lang` en el enlace compartido, y cambiar de idioma no reinicia nada.
15. Toda la notación usa superíndices reales y variables en cursiva (kⁿ, 3⁴⁰, 10¹⁹); en ningún texto visible aparece `^`. Hay tests del analizador de notación.
16. Divide y vencerás da el mismo veredicto que el retroceso en al menos 300 bodas pequeñas aleatorias (k = 2, 3, 4 y las tres estructuras); todo reparto que encuentra pasa `verify`; reproducir sus eventos desde un salón vacío reproduce el reparto devuelto y ninguna rama fallida deja invitados sentados; en una boda formada por grupos disjuntos su número de eventos es como mucho la suma de los de cada grupo por separado más una sobrecarga fija y declarada.
17. Con `structure` por defecto (`random`) cada semilla produce exactamente la misma boda que antes de añadir estructuras.
18. Vista espectral: la multiplicidad del autovalor 0 coincide con el número de componentes calculado recorriendo el grafo, en muchas bodas aleatorias y estructuradas; la cota de Hoffman nunca supera el mínimo real en bodas pequeñas resueltas de forma exhaustiva; Jacobi reconstruye la matriz a partir de su descomposición dentro de la tolerancia.
19. El orden espectral da los mismos veredictos que el retroceso en las pruebas cruzadas, aparece en el selector y en el Experimento, y su trabajo previo se cuenta aparte de los pasos.
20. La difusión de calor conserva el calor total, tiende a 1/|C| dentro de la componente de origen y a 0 fuera, no arranca sola y respeta `prefers-reduced-motion`.
21. Flujo de gradiente: todo `found` pasa `verify`; nunca termina en `none`; un `stuck` lleva antes un `converged` con los choques que quedan y se muestra como "Atascado", nunca como "No hay reparto"; la misma boda y el mismo dt dan el mismo recorrido; el reproductor aplica y deshace `flow` y `converged` en la barra de tiempo; en bodas fáciles encuentra reparto en la mayoría de los casos; hay al menos una boda difícil documentada en la que se atasca y el retroceso demuestra que sí hay reparto.
22. El Experimento muestra, para el flujo de gradiente, la fracción de repartos, de atascos y de límites frente a n o frente al grado medio, la mediana de pasos de las ejecuciones que terminan y cuántos atascos tenían reparto según el método exacto.
23. El Experimento admite n hasta 400 con rango, paso, bodas por tamaño y límite elegibles; sigue respondiendo y se puede cancelar; da una estimación del tiempo restante; marca el muro de cada método exacto en la gráfica y en una tabla, ajusta b solo por debajo del muro y muestra el rango; no ejecuta el orden espectral por encima de 120.
24. El barrido de dificultad indica el pico y la pendiente a cada lado para cada método exacto.
25. Todo `none` se comprueba con un método exacto independiente cuando termina dentro del límite; la página y el CSV dan las cuentas, y un desacuerdo se muestra como error.

## Entorno: WSL2

- Crear el proyecto dentro del sistema de archivos de Linux (por ejemplo `~/proyectos/mesas-np`), no bajo `/mnt/c`: la recarga en caliente de Vite es lenta y poco fiable sobre discos de Windows.
- Comprobar Node con `node -v`. Si no está o es antiguo, instalar la LTS actual con nvm.
- Abrir `http://localhost:5173` desde el navegador de Windows. Si no conecta, arrancar con `npm run dev -- --host` y usar la dirección de red que imprime Vite.

## Fuera de alcance

- Backend, base de datos, cuentas de usuario.
- Límite de sillas por mesa.
- Traducción a SAT y uso de solvers externos (posible ampliación futura).
