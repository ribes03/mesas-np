import type { Messages } from './en'

/** Spanish texts: the only non-English text allowed in the repository. Must have every key of en.ts. */
export const es: Messages = {
  // Page
  'app.title': 'Mesas de boda: $P contra NP$',
  'app.intro':
    'Sienta a todos los invitados sin que dos enfadados compartan mesa. **Comprobar** un reparto siempre es rápido. **Encontrar** uno con 2 mesas también (hay truco). Con 3 mesas o más, los mejores métodos conocidos explotan de forma exponencial. Míralo pasar.',
  'app.language': 'Idioma',
  'app.language.en': 'Inglés',
  'app.language.es': 'Español',
  'app.solving': 'Resolviendo sin animar…',
  'footer.disclaimerTitle': 'Qué demuestra esta demo y qué no.',
  'footer.disclaimer':
    'Que un método vaya rápido en los casos probados aquí es una evidencia empírica, no una demostración. Usa la aplicación para entender cómo funciona un método e intentar romperlo con casos difíciles; una afirmación sobre su coste en el peor caso necesita una prueba matemática aparte.',
  'footer.version': 'Mesas de boda v{version} · Licencia MIT',

  // Guests
  'guest.numbered': 'Invitado {number}',

  // Algorithms
  'algorithm.propagation.name': 'Propagación (solo 2 mesas)',
  'algorithm.propagation.description':
    'Sienta a un invitado en la mesa 1, manda a sus enemigos a la 2, a los enemigos de estos a la 1, y así sucesivamente. Nunca deshace nada: tiempo polinómico.',
  'algorithm.backtracking.name': 'Retroceso',
  'algorithm.backtracking.description':
    'Prueba cada mesa para cada invitado y deshace la elección anterior cuando se atasca. Sirve para cualquier número de mesas, pero puede tardar un tiempo exponencial.',
  'algorithm.divideAndConquer.name': 'Divide y vencerás',
  'algorithm.divideAndConquer.description':
    'Sienta a los invitados forzados, separa el resto en grupos sin enfados entre ellos y resuelve cada grupo por su cuenta; dentro de un grupo prueba todas las mesas para un invitado puente que lo rompa.',
  'algorithm.spectralOrdering.name': 'Orden espectral',
  'algorithm.spectralOrdering.description':
    'Retroceso que decide a los invitados en el orden del autovector de Fiedler, de modo que los invitados cercanos en el grafo de enfados van seguidos. Los autovectores se calculan una vez antes de empezar.',
  'complexity.spectralOrdering':
    'Sigue siendo retroceso: en el peor caso prueba $k^n$ combinaciones. El orden espectral es una heurística sin ganancia demostrada en el peor caso.',
  'algorithm.gradientFlow.name': 'Flujo de gradiente (continuo)',
  'algorithm.gradientFlow.description':
    'Cada invitado reparte probabilidades entre las mesas y fluye cuesta abajo por una energía que cuenta las parejas enfadadas que comparten mesa. Solo es fiable cuando devuelve un reparto verificado: si se atasca, eso no dice nada sobre si existe un reparto.',
  'complexity.gradientFlow':
    'Una relajación continua sin garantía: encuentra reparto en las bodas fáciles pero puede quedarse en un mínimo local frustrado en las difíciles, y obligarlo a acertar siempre trasladaría el coste exponencial a la longitud de la trayectoria o al tamaño del paso. No es un procedimiento de decisión: «atascado» nunca significa «no hay reparto».',
  'algorithm.greedy.name': 'Voraz (plantilla)',
  'algorithm.greedy.description': 'Cada invitado ocupa la primera mesa libre y nunca se mueve. Rápido, pero puede rendirse.',

  // Big-O
  'complexity.verify': 'Comprobar mira cada pareja enfadada una vez, así que el trabajo crece al mismo ritmo que el número de parejas enfadadas.',
  'complexity.propagation':
    'Cada invitado se sienta una sola vez y cada pareja enfadada se mira un número fijo de veces; nunca se deshace nada.',
  'complexity.backtracking':
    'En el peor caso prueba todas las mesas para todos los invitados, $k × k × … × k = k^n$ combinaciones, antes de poder responder.',
  'complexity.bruteForce': 'Cada uno de los $n$ invitados puede sentarse en cualquiera de las $k$ mesas, así que hay $k^n$ repartos posibles.',
  'complexity.divideAndConquer':
    'Para este método no hay demostrada en general una cota mejor que esta en el peor caso; se vuelve rápido cuando la boda se rompe en grupos independientes pequeños, porque sus costes se suman en lugar de multiplicarse.',
  'complexity.greedy': 'Cada invitado mira a sus enemigos una vez y ocupa la primera mesa libre, sin deshacer nunca.',
  'bigO.legend': '$n$ = invitados · $m$ = parejas enfadadas · $k$ = mesas',
  'bigO.polynomial': 'polinómico',
  'bigO.exponential': 'exponencial',
  'bigO.noProvenBound': 'sin cota demostrada',
  'bigO.whatTitle': '¿Qué significa $O(…)$?',
  'bigO.whatBody1':
    'La notación O grande describe cómo crece el número de pasos a medida que la boda se hace más grande, sin tener en cuenta factores constantes.',
  'bigO.whatBody2':
    '$O(n + m)$ significa que el trabajo crece en proporción a los invitados más las parejas enfadadas: el doble de boda, más o menos el doble de trabajo. Eso es polinómico.',
  'bigO.whatBody3':
    '$O(k^n)$ significa que cada invitado más multiplica el trabajo por $k$: con 3 mesas, un invitado más puede triplicarlo. Eso es exponencial.',
  'bigO.whatBody4':
    'La separación entre polinómico y exponencial es justo lo que enseña esta demo: es la diferencia entre $P$ y (hasta donde se sabe) los problemas $NP$-completos.',
  'growth.change': '$n$ {from} → {to}:',
  'growth.grows': '{notation} crece {delta} pasos',
  'growth.shrinks': '{notation} baja {delta} pasos',
  'growth.times2': '{notation} se duplica',
  'growth.times3': '{notation} se triplica',
  'growth.times4': '{notation} se cuadruplica',
  'growth.timesN': '{notation} se multiplica por {factor}',
  'growth.divided2': '{notation} se reduce a la mitad',
  'growth.divided3': '{notation} se reduce a un tercio',
  'growth.divided4': '{notation} se reduce a un cuarto',
  'growth.dividedN': '{notation} se divide entre {factor}',
  'growth.changes': '{notation} pasa de {before} a {after}',

  // Controls
  'controls.label': 'Controles',
  'controls.wedding': 'Boda',
  'controls.imported': 'Importada: **{label}**. Cambia cualquier ajuste de abajo para volver a una boda generada.',
  'controls.guests': 'Invitados $n$',
  'controls.tables': 'Mesas $k$',
  'controls.difficulty': 'Dificultad',
  'difficulty.easy': 'fácil',
  'difficulty.hard': 'difícil',
  'difficulty.impossible': 'imposible',
  'controls.structure': 'Estructura',
  'structure.random': 'aleatoria',
  'structure.clustered': 'en grupos',
  'structure.tree': 'en árbol',
  'controls.seed': 'Semilla',
  'controls.newWedding': 'Nueva boda',
  'controls.method': 'Método',
  'controls.notForTables': '(no sirve para {k} mesas)',
  'controls.heuristic': 'Heurística: primero quien tenga menos mesas libres (DSATUR)',
  'controls.stepLimit': 'Límite de pasos',
  'controls.playback': 'Reproducción',
  'controls.play': 'Reproducir',
  'controls.pause': 'Pausa',
  'controls.stepBack': 'Paso atrás',
  'controls.step': 'Paso a paso',
  'controls.reset': 'Reiniciar',
  'controls.speed': 'Velocidad',
  'controls.speedValue': '{rate} pasos/s',
  'controls.speedMax': 'máx.',
  'controls.solve': 'Resolver sin animar',
  'controls.manualMode': 'Modo manual',
  'controls.manualModeHint': 'Sienta tú a los invitados: haz clic en un invitado para pasarlo a la mesa siguiente',

  // Share, import and export
  'share.title': 'Compartir',
  'share.copyLink': 'Copiar enlace',
  'share.copied': 'Enlace copiado (paso {step}).',
  'share.copyPrompt': 'Copia este enlace:',
  'share.tooLarge':
    'Esta boda importada es demasiado grande para caber en un enlace (más de 2.000 caracteres). Expórtala y comparte el archivo.',
  'io.title': 'Importar / Exportar',
  'io.import': 'Importar boda…',
  'io.weddingJson': 'Boda .json',
  'io.weddingCol': 'Boda .col',
  'io.seatingPlanJson': 'Reparto .json',
  'io.formats': 'Bodas: JSON o DIMACS .col (el formato estándar de coloración de grafos).',
  'io.imported': 'Importado {file}.',
  'io.importFailed': 'No se pudo importar {file}: {reason}',
  'io.importedLabel': '{file} ({guests} invitados, {feuds} parejas enfadadas)',
  'io.fromLink': 'desde un enlace',

  // Errors raised while reading files and links
  'error.notJson': 'El archivo no es JSON válido',
  'error.notObject': 'Se esperaba un objeto JSON',
  'error.guestsList': '"guests" debe ser una lista de nombres',
  'error.feudsList': '"feuds" debe ser una lista de parejas [invitado, invitado] por índice',
  'error.unknownGuest': 'La pareja enfadada {a}-{b} menciona a un invitado que no existe',
  'error.tooManyGuests': 'Demasiados invitados ({count}); el límite es {limit}',
  'error.tooManyFeuds': 'Demasiadas parejas enfadadas ({count}); el límite es {limit}',
  'error.dimacsHeader': 'Línea {line}: se esperaba "p edge <nodos> <aristas>"',
  'error.dimacsNodeCount': 'Línea {line}: número de nodos no válido',
  'error.dimacsEdgeBeforeHeader': 'Línea {line}: arista antes de la línea "p"',
  'error.dimacsBadEdge': 'Línea {line}: arista no válida "{edge}"',
  'error.dimacsMissingHeader': 'Falta la línea "p edge <nodos> <aristas>"',
  'error.linkWedding': 'La boda del enlace está mal formada',
  'error.ignoredLinkWedding': 'Se ha ignorado la boda del enlace: {reason}',
  'error.invalidPlan': 'Error: "{name}" dice haber encontrado un reparto, pero no pasa la comprobación ({reason}).',
  'error.invalidPlanConflicts': '{count} parejas enfadadas comparten mesa',
  'error.invalidPlanUnseated': 'hay invitados sin sentar',

  // Hall
  'hall.label': 'Salón con {guests} invitados y {feuds} parejas enfadadas',
  'hall.guestAtTable': '{name}: mesa {table}',
  'hall.guestUnseated': '{name}: sin sentar',
  'hall.caption': '**Salón.** {guests} invitados, {feuds} parejas enfadadas. Una línea roja une a invitados enfadados en la misma mesa.',
  'gauge.steps': 'pasos',
  'gauge.bound': 'cota',
  'gauge.caption': 'Regla logarítmica: la barra negra son los pasos dados hasta ahora; la marca roja, la cota.',

  // Manual mode
  'manual.title': 'Modo manual',
  'manual.seated': 'Sentados {seated} / {total}',
  'manual.conflicts': 'Conflictos:',
  'manual.checked': 'Comprobadas {count} parejas enfadadas · {notation}',
  'manual.valid': '¡Reparto válido! Comprobarlo ha sido inmediato; lo difícil era encontrarlo.',
  'manual.hint': 'Haz clic en los invitados para cambiarlos de mesa. Las líneas rojas son invitados enfadados en la misma mesa.',
  'manual.clear': 'Vaciar mesas',

  // Timeline
  'timeline.title': 'Barra de tiempo',
  'timeline.position': 'Paso {position} de {total}',
  'timeline.positionSoFar': 'Paso {position} de {total} por ahora',
  'timeline.slider': 'Posición en el registro de eventos',
  'timeline.truncated':
    'El registro solo guarda los últimos {capacity} eventos: ya no se puede volver a los pasos anteriores al {first} (se sigue contando).',

  // Counters
  'counters.title': 'Contadores',
  'counters.seatedNow': 'Sentados ahora',
  'counters.seatings': 'Veces sentado',
  'counters.undos': 'Veces deshecho',
  'counters.steps': 'Pasos',
  'counters.time': 'Tiempo',
  'counters.noResult': 'Aún no hay resultado',
  'controls.stepSize': 'Paso $dt$',
  'controls.stepSizeLabel': 'Paso de integración dt',
  'flow.trustOnlyFound':
    '**Solo es fiable cuando devuelve un reparto verificado.** Si se atasca, eso no dice nada sobre si existe un reparto; compruébalo con un método exacto antes de afirmar nada.',
  'flow.energy': 'Energía $E$',
  'flow.conflicts': 'Choques (reparto argmax)',
  'flow.iterations': 'Pasos de integración',
  'flow.state': 'Estado',
  'flow.moving': 'en movimiento',
  'flow.converged': 'convergido',
  'flow.found': 'parado: el reparto argmax no tiene choques',
  'flow.limit': 'parado por el límite de pasos',
  'flow.showDistributions': 'Mostrar el reparto de probabilidad de cada invitado entre las mesas',
  'flow.caption':
    'Una ecuación diferencial, $dp/dt$ cuesta abajo en una energía, cuya solución lleva el número $e$ (cada paso multiplica por $e^{−dt·∇E}$): rueda hasta el fondo en las bodas fáciles y puede quedar atrapada en las difíciles. La otra herramienta continua es la difusión de calor.',
  'flow.openHeat': 'Abrir la difusión de calor',
  'flow.stuckNote':
    '«Atascado» no es «no hay reparto»: el flujo se ha quedado en un mínimo local frustrado y puede que sí exista un reparto.',
  'flow.crossCheck': 'Comprobar esta boda con el retroceso',
  'hall.flowShare': '{percent} % de seguridad',
  'result.found': 'Hay reparto',
  'result.none': 'No hay reparto',
  'result.stuck': 'Atascado en un mínimo local frustrado (no demuestra que no haya reparto)',
  'result.limit': 'Límite alcanzado',
  'counters.splits': 'Divisiones',
  'counters.largestGroup': 'Mayor grupo resuelto',
  'counters.depth': 'Profundidad de recursión actual',
  'gain.few': '{count} grupos independientes de {sizes} invitados: {formula}',
  'gain.many': '{count} grupos independientes, el mayor con {largest} invitados: {formula}',
  'gain.insteadOf': 'en lugar de',
  'hall.groups': 'Grupos independientes: {list}',
  'hall.groupsSolving': 'Grupos independientes: {list}; resolviendo **{letter}**',
  'hall.nested': 'divisiones anidadas dentro: {count}',
  'hall.groupItem': '{letter} ({size})',
  'hall.bridgeGuest': 'invitado puente: {name}',
  'counters.possiblePlans': 'Repartos posibles',
  'counters.bound': 'cota',
  'counters.worstCase': 'peor caso',
  'counters.boundBar': 'Pasos usados frente a la cota, en una regla logarítmica',
  'counters.everyPlan': 'Probar todos los repartos: {notation}, {kind}',

  // Experiment
  'experiment.title': 'Experimento',
  'experiment.intro':
    'Para $n$ = {first}, {second}, … hasta el máximo, genera varias bodas **difíciles** por tamaño y cuenta los pasos de cada método. En escala logarítmica, el crecimiento exponencial es una recta ascendente y el polinómico se queda casi plano.',
  'experiment.upTo': 'Hasta $n$',
  'experiment.samples': 'Bodas por tamaño',
  'experiment.firstSeed': 'Primera semilla',
  'experiment.stepLimit': 'Límite de pasos por ejecución',
  'experiment.structure': 'Estructura de las bodas',
  'experiment.methods': 'Métodos',
  'experiment.seriesLabel': '{name}, {k} mesas',
  'experiment.heuristic': 'Usar la heurística donde se pueda',
  'experiment.run': 'Lanzar experimento',
  'experiment.cancel': 'Cancelar',
  'experiment.exportCsv': 'Exportar CSV',
  'experiment.running': 'En marcha… {done} / {total} ejecuciones ({percent} %)',
  'experiment.finished': 'Terminado: {done} ejecuciones.',
  'experiment.cancelled': 'Cancelado tras {done} ejecuciones.',
  'experiment.failed': 'Ha fallado.',
  'experiment.workerFailed': 'El experimento se ha detenido con un error: {reason}',
  'experiment.scale': 'Escala',
  'experiment.linear': 'Lineal',
  'experiment.logarithmic': 'Logarítmica',
  'experiment.placeholder': 'Lanza el experimento para dibujar la gráfica.',
  'experiment.hollow':
    'Puntos huecos: la propia mediana alcanzó el límite de pasos, así que la real es al menos esa. Esos tamaños no entran en los ajustes.',
  'experiment.fitLinear': 'medido $≈ {a}·n$',
  'experiment.fitExponential': 'medido $≈ {c} · {b}^n$',
  'experiment.fitScope': '{fit}, ajustado con {sizes} tamaños hasta $n$ = {maxN}',
  'experiment.noFit': 'sin ajuste: solo {sizes} tamaños tienen la mediana por debajo del límite de pasos (hacen falta al menos {min})',
  'chart.pointCapped': '{series}, $n$ = {n}: mediana de al menos {median} pasos ({limited} de {runs} ejecuciones alcanzaron el límite)',
  'experiment.fitNote':
    'Los ajustes se miden sobre bodas difíciles aleatorias. La O grande es una cota superior del peor caso, así que los recuentos medidos suelen quedar muy por debajo. Las líneas discontinuas muestran los ajustes.',
  'experiment.setup':
    '{series}: antes de su primer paso calcula una vez los autovectores (método de Jacobi), mediana de {rotations} rotaciones por boda, cada una de $O(n)$ operaciones. Ese trabajo se cuenta aquí, aparte: no está en los pasos, ni en la gráfica, ni en el ajuste; el tiempo del CSV (columna ms) sí lo incluye.',
  'chart.label': 'Mediana de pasos frente al número de invitados',
  'chart.xAxis': 'Invitados ($n$)',
  'chart.yAxis': 'Mediana de pasos',
  'chart.yAxisLog': 'Mediana de pasos (escala logarítmica)',
  'chart.point': '{series}, $n$ = {n}: mediana {median} pasos',
  'chart.pointLimited': '{series}, $n$ = {n}: mediana {median} pasos ({limited} ejecuciones alcanzaron el límite)',

  // Vista espectral
  'spectral.title': 'Vista espectral',
  'spectral.tooLarge': 'Esta boda es demasiado grande para la vista espectral (como mucho {limit} invitados).',
  'spectral.components': 'Componentes conexas',
  'spectral.componentsValue': '{count} (multiplicidad del autovalor 0 de la Laplaciana $L = D − A$)',
  'spectral.fiedler': 'Valor de Fiedler',
  'spectral.fiedlerValue': '$λ_2$ = {value}: la boda es conexa; cuanto mayor, más cuesta partirla en dos',
  'spectral.fiedlerZero': '$λ_2$ = 0: la boda se rompe en trozos separados',
  'spectral.hoffman': 'Cota inferior de Hoffman',
  'spectral.hoffmanValue': '$⌈1 + λ_{max} / (−λ_{min})⌉ = ⌈1 + {top} / {bottom}⌉ = ⌈{raw}⌉$ = **{bound}** mesas',
  'spectral.hoffmanNoFeuds': 'sin parejas enfadadas: **{bound}** mesa',
  'spectral.tables': 'Mesas',
  'spectral.tablesKnown': '$k$ = {k} elegidas · mínimo real $χ$ = **{chromatic}**',
  'spectral.tablesUnknown': '$k$ = {k} elegidas · mínimo real $χ$ desconocido (su búsqueda agotó el presupuesto de pasos)',
  'spectral.verdictTooFew': 'La cota sola demuestra que $k$ = {k} mesas no bastan: hacen falta al menos {bound}.',
  'spectral.verdictUnknown': 'Hacen falta al menos {bound} mesas; el mínimo real no se resolvió dentro del presupuesto.',
  'spectral.verdictTight': 'Ajustada aquí: la cota {bound} coincide con el mínimo real.',
  'spectral.verdictLoose': 'Holgada aquí: la cota dice {bound} y el mínimo real es {chromatic}.',
  'spectral.cost':
    'Se calcula una vez por boda con el método de Jacobi: {sweeps} barridos, {rotations} rotaciones (cada una actualiza $O(n)$ entradas; $O(n^3)$ por barrido). Es polinómico y no cuenta como pasos.',
  'spectral.colourBy': 'Colorear invitados por',
  'spectral.colour.tables': 'mesas',
  'spectral.colour.cut': 'corte espectral',
  'spectral.colour.heat': 'calor',
  'spectral.manualNote': 'El modo manual mantiene los colores de las mesas.',
  'spectral.cutSummary':
    'Signo de cada invitado en el autovector de Fiedler: {minus} invitados en el lado −, {plus} en el lado +; {crossing} parejas enfadadas cruzan el corte (discontinuas).',
  'spectral.cutZero': '{count} invitados quedan justo sobre el corte (0).',
  'spectral.cutDisconnected': 'Con $λ_2$ = 0 el corte solo separa trozos que ya están separados.',
  'spectral.caveat':
    'Son cotas y pistas en tiempo polinómico, no la respuesta exacta: hay grafos coespectrales (mismos autovalores) que necesitan distinto número de mesas, así que el espectro no decide si existe un reparto.',
  'spectral.thetaTitle': 'Theta de Lovász',
  'spectral.thetaBody':
    'El refuerzo natural es la función theta de Lovász $ϑ$, una cota calculada con programación semidefinida que siempre queda entre el número de clique y el número cromático, y es exacta en los grafos perfectos. Esta demo no la calcula: un resolvedor de programación semidefinida queda fuera de alcance.',
  'heat.model':
    'El calor fluye por las parejas enfadadas: $x(t) = e^{−tL} x(0)$, calculado en la base de autovectores, donde cada modo de autovalor $λ$ decae como $e^{−λt}$.',
  'heat.clickPrompt': 'Haz clic en un invitado del salón para dejarle una unidad de calor.',
  'heat.play': 'Reproducir difusión',
  'heat.pause': 'Pausa',
  'heat.restart': 'Volver a $t$ = 0',
  'heat.time': '$t$ = {t}',
  'heat.timeLabel': 'Tiempo de difusión',
  'heat.source': 'Origen: **{name}**. Calor total {total} (se conserva). Los números de los invitados son porcentajes de la unidad.',
  'heat.componentWhole':
    'Los {size} invitados están conectados, así que el calor tiende a $1/|C|$ = {equilibrium} % cada uno (el modo de autovalor 0).',
  'heat.componentPart':
    'El calor se queda en la componente conexa del origen, de {size} invitados, y tiende allí a $1/|C|$ = {equilibrium} % cada uno (su modo de autovalor 0); los otros {others} invitados se quedan a 0 %.',
  'heat.range': 'Escala de color estirada al rango actual en esa componente: de {min} % a {max} %.',
  'heat.fiedler':
    'La diferencia que más tarda en borrarse: el signo de calor − $1/|C|$ coincide con el corte de Fiedler de la componente en {agree} de {of} invitados (salvo intercambiar los lados).',
  'heat.caption':
    '$e^{−tL}$ reúne en un solo objeto el número $e$, la Laplaciana y una ecuación diferencial, $dx/dt = −Lx$. Se calcula en tiempo polinómico, así que, como las demás herramientas espectrales, da pistas, no el reparto exacto.',
  'hall.cutSide': '{name}: lado {side} del corte espectral',
  'hall.heatValue': '{name}: calor {percent} % de la unidad',
}
