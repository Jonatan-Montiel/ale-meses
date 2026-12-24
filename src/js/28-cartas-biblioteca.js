/* Las cartas existentes conservan su texto principal. Solo las marcadas como nuevas se dan de alta. */
const CARTAS_BIBLIOTECA=[
  {
    w:'estés triste',
    claves:['estes triste','te sientas triste','te sientas bajoneada'],
    textos:[
      'Si hoy te cuesta hasta decirme qué te pasa, igual quisiera estar contigo. Me sentaría a tu lado, lo bastante cerca para que encontraras mi mano sin tener que buscarla, y dejaría que el silencio nos hiciera compañía. A veces pienso que una de las cosas más íntimas de quererte es que puedas estar triste conmigo y seguir sintiéndote querida. Me importa la sonrisa que se te asoma cuando estás feliz. También me importa todo lo que hay en ti cuando esa sonrisa tarda en volver.',
      '{ella}, quisiera poder prestarte por un ratito la forma en que te miro. Tal vez verías que incluso en un día en que te sientes apagada hay tanto de ti que me conmueve. Tu tristeza tiene derecho a ocupar espacio entre nosotros. Yo me quedaría cerquita, con ganas de escucharte si te nacen palabras y de abrazarte si no llegan. Hay días en los que decirte «te amo» me sale bajito, como si te lo dijera al oído. Hoy quiero decírtelo así.',
      'Me gustaría encontrarte en uno de esos ratos en que por fin puedes dejar caer los hombros y reconocer que algo te dolió. Quisiera recibir lo que me cuentes con todo el cuidado que merece, porque viene de ti. Me enamora que puedas mostrarme un pedacito de lo que llevas dentro, incluso cuando hacerlo te cuesta. Si esta carta pudiera terminar como quiero, yo estaría junto a ti, con la mejilla pegada a tu pelo y diciéndote que te quiero aquí, tal como te encuentras hoy.',
      'Hay algo que a veces se me queda atorado cuando intento decirte cuánto te quiero. Quisiera que lo sintieras justo en los momentos en que te cuesta quererte a ti. Que te alcanzara mi cariño en medio de la tristeza, aunque sea como se siente el calor de una mano en la espalda. Cuando pienso en una vida juntos, también me imagino las tardes en que uno de los dos necesita compañía para atravesar algo difícil. Si hoy es una de esas tardes, quiero estar de tu lado.',
    ],
  },
  {
    w:'me extrañes',
    claves:['me extranes','me estes extranando'],
    textos:[
      'También me haces falta, y a veces me da ternura lo específica que puede ser esa falta. Quiero oír la pausa que haces antes de explicar algo que te importa. Quiero poder voltear y descubrir qué cara pusiste cuando dije una tontería. Sobre todo, quiero tenerte a la distancia de un beso que todavía puedo pensarlo dos veces para saborearlo y darlo de todos modos. Mientras llega el momento de verte, te guardo esas ganas y las ganas de que un día despedirnos nos tome mucho menos tiempo.',
      'Te extraño en los ratitos en que se me ocurre algo que te diría al oído si estuvieras aquí. Me quedo imaginando cómo me contestarías y me da risa que puedas alegrarme aun en tu ausencia. A veces cierro los ojos y pienso en la confianza que se necesita para recargar todo el peso de la cabeza en el hombro de alguien. Quiero que tengas ese lugar conmigo, {ella}. Y quiero llegar al día en que pueda ofrecerte el hombro con solo sentarme junto a ti.',
      'Cuando pienso en volver a verte, me pasa algo curioso. Me emocionan las cosas que solemos imaginar para un reencuentro, pero también me da ilusión el instante en que todo se calma y ya solo estamos juntos. Poder mirarte sin contar cuánto falta, hablar de algo pequeño y tocarnos las manos porque sí. Me gustaría compartir tantos días contigo que esa sencillez se nos haga familiar y todavía me dé gusto cada vez. Por ahora, hasta imaginarla hace que te extrañe más.',
      'A veces quisiera tenerte enfrente para decirte algo muy sencillo y muy grande al mismo tiempo. Me importa la vida que pasa cuando estamos separados. Quiero saber qué te conmovió, qué te sacó una risa y de qué traes ganas para mañana. Te amo también en esa distancia, cuando conocerte depende de escuchar con ganas y de hacerte un lugar en mi día. Y cuando te vuelva a tener cerca, quiero abrazarte con tiempo, que sepas con el cuerpo entero cuánto te estuve esperando.',
    ],
  },
  {
    w:'no puedas dormir',
    claves:['no puedas dormir','no logres dormir','no puedas conciliar el sueno','no te puedas dormir'],
    textos:[
      'Si yo pudiera estar ahí, te diría buenas noches con la voz que uno usa cuando quiere que el mundo se oiga un poquito menos. Tal vez me quedaría despierto unos minutos, feliz de estar acostado junto a ti y de sentir cómo se va haciendo más tranquila tu respiración. Me gusta pensar que algún día tantas noches nuestras van a empezar así, con palabras sueltas y el gusto de reconocernos en la oscuridad. Mientras llega ese futuro, te dejo estas palabras del lado de la almohada donde me gustaría estar.',
      'A estas horas, imaginar que estás a mi lado tiene algo de consuelo. Podría sentir que te mueves para encontrar cómo quedarte cómoda y acercarme lo suficiente para que nos rozaran los pies. Quizá se nos ocurriría una última cosa que decirnos justo cuando ya habíamos sospechado que el otro se durmió. Me ilusionan esas pequeñas escenas de una vida contigo, {ella}. Qué bonito sería que, cuando el sueño tarde, encontráramos compañía hasta en ese momento en que ninguno de los dos tiene mucho que decir.',
      'Hay noches en que me gustaría que lo último que oyeras fuera mi voz diciéndote cuánto me alegra que existas. Querría decírtelo casi en secreto, con la cara muy cerca de la tuya, sintiendo que al resto del mundo le toca esperar hasta mañana. Quererte me ha hecho desear un futuro que también tenga ratos así de quedos. Una cama tibia, una frase que se queda a medias y alguien que te sigue queriendo mientras se queda dormido. Si pudiera darte esa noche ahora mismo, lo haría.',
      'Me enternece pensar en la cara que pondrías si, justo a punto de dormirnos, me oyeras susurrar «oye, te amo» como si acabara de acordarme. La verdad es que lo pienso despierto y a deshoras, y a veces me cuesta dejarlo para el día siguiente. Quisiera pasar muchas noches a tu lado para decírtelo de todas las formas que se me ocurran. Cuando me gane el sueño antes de encontrar las palabras, espero que mi mano siga cerquita de la tuya y que eso también te lo diga.',
    ],
  },
  {
    w:'necesites una sonrisa',
    claves:['necesites una sonrisa','quieras sonreir','necesitas sonreir'],
    textos:[
      'Te confieso una debilidad. Si alcanzo a ver que estás a punto de sonreír, me quedo esperando ese segundo en que ya no te puedes aguantar. Se me hace difícil seguir con lo que estaba diciendo porque yo también empiezo a sonreír y casi se me olvida por qué. Si te tengo enfrente, seguro intento hacerme el serio para que dure tantito más. Y si caigo primero en la risa, ni modo. Quererte tiene esa ventaja de que perder la compostura contigo se siente como ganar algo.',
      'Si estuvieras aquí, juraría que puedo darte un beso con toda la seriedad del mundo. Lo más probable es que, en cuanto me vieras intentando poner cara solemne, acabaríamos riéndonos antes de que te alcanzara. Qué suerte la mía, {ella}, poder desear de la misma persona un beso y una carcajada. Me gusta que en lo que siento por ti quepan las ganas de acercarme despacito y también las de hacer el ridículo con tal de verte feliz. Por cierto, el beso sigue pendiente.',
      'Tengo una idea de cómo contarían nuestra historia en una película. Cortarían justo antes de que yo dijera otra tontería por nervios y la música me haría quedar mucho más encantador. Yo preferiría la versión larga, donde tú te ríes, me tienes que pedir que termine la frase y acabas enterándote de que solo te quería decir que me gustas un montón. Me encanta imaginarnos viviendo un amor donde a veces nos salga algo hermoso y a veces nos salga un chiste sin querer. Yo quiero las dos escenas.',
      'De todas las cosas que me gustaría regalarte, la más difícil de envolver sería una risa de esas que te hacen buscar de qué agarrarte. Si estuviera contigo, me dejaría agarrar del brazo y haría un esfuerzo por evitar el comentario que nos eche a perder la compostura otra vez. Apuesto a que me duraría poco. Con toda la emoción que me da imaginar un futuro a tu lado, también me hace feliz pensar en llegar a viejitos y seguir haciéndonos reír por pura confianza.',
    ],
  },
  {
    w:'dudes de ti',
    claves:['dudes de ti','dudas de ti','no confies en ti'],
    textos:[
      'Cuando dudas de ti, me acuerdo de cuánto me gusta el tiempo que te tomas para entender lo que sientes y decidir qué quieres hacer con eso. Hay algo muy tuyo en la manera en que piensas las cosas, y me da gusto que me dejes conocerla. Yo también puedo verme desde lo que me faltó y olvidarme de todo lo demás. Si hoy te estás mirando así, quisiera estar cerca para decirte algo que a mí me cuesta recordar de mí mismo. Mereces el cariño que das con tanta facilidad.',
      'Admiro de ti cosas que quizá pasan rápido a tus propios ojos. La atención con la que eliges tus palabras cuando algo te importa. La honestidad que hace falta para cambiar de opinión. Las ganas de saber más aun cuando admitir que tienes dudas te incomoda. Cada vez que me acerco a esa parte de ti, me alegro de quererte. Te lo digo con mucho cariño, {ella}, porque tu forma de estar en el mundo me importa muchísimo y quiero seguir conociéndola cuando vengan tiempos nuevos.',
      'Me gustas cuando tienes algo clarísimo y se te nota en la voz. Y cuando te quedas pensando, buscando cómo decir lo que todavía no tiene forma, me entran unas ganas enormes de escuchar. Hay una clase de confianza que me ilusiona tener contigo, la de poder vernos aprendiendo y seguir sintiendo orgullo el uno del otro. Te amo con toda la calma que hace falta para que puedas ir descubriéndote a tu paso. Y me emociona pensar en cuántas veces voy a conocer una parte nueva de ti.',
      'Si te viera dudando de todo lo que traes dentro, quisiera decirte cuánto me alegra que el futuro tenga tantas oportunidades de escucharte decir qué piensas. Me interesa la forma en que llegas a una idea y la libertad con la que puedes hacerla tuya. Cuando me cuentas lo que quieres, siento que tengo el privilegio de asomarme a tu vida por una puerta que tú decides abrir. Quiero estar contigo de una manera que te deje toda la libertad de ser, cambiar y volver a empezar.',
    ],
  },
  {
    w:'tengas miedo',
    claves:['tengas miedo','sientas miedo','te de miedo'],
    textos:[
      'Si pudiera acompañarte justo ahora, me sentaría donde pudieras alcanzarme con la mano. A veces esa cercanía dice algo que a mí me cuesta poner en una frase. Me importa tanto lo que estás viviendo que quisiera estar contigo mientras lo vives. Quiero que el miedo, si viene, encuentre sitio para decirse entre nosotros. Y que después de nombrarlo todavía puedas mirarme y ver a la misma persona que está enamorada de ti, con ganas de quedarse el tiempo que a los dos nos haga falta.',
      'Conmigo puedes decir «me da miedo» y dejar que la frase se quede en el aire el tiempo que necesites. Yo quiero escucharla entera, incluso si viene con silencios largos. Me importa aprender cómo puedo estar cerca de ti en momentos así, porque quiero una vida que nos deje buscar al otro cuando se nos mueve el piso. Si hoy te tuviera al lado, {ella}, querría que el peso de mi mano en la tuya te dijera con qué cariño estoy aquí.',
      'Hay una imagen nuestra que me gusta mucho. Estamos sentados a la orilla de la cama y alguno por fin se anima a contarle al otro eso que le cuesta tanto decir. El otro se arrima, pregunta si puede abrazarlo y se queda un rato largo. Esa intimidad que me imagino contigo me llena de ternura. Quiero merecer la confianza con que algún día me mires y sepas que tu miedo está a salvo conmigo, porque tú me importas muchísimo incluso en las cosas que te cuesta mostrar.',
      'Te amo, y a veces la manera más sincera de decirlo que se me ocurre es imaginarme haciendo espacio para lo que sientes cuando se pone difícil. A tu lado quisiera poder hablar de lo que asusta sin correr a llenar cada silencio. Hay veces en que tener a alguien cerca es lo que nos deja descansar tantito de tener miedo a solas. Ojalá al leerme puedas sentir lo que haría si estuviera ahí. Me acercaría despacio y te diría que estoy contigo.',
    ],
  },
  {
    w:'estés cansada',
    claves:['estes cansada','te sientas cansada','estes agotada'],
    textos:[
      'Me dan ganas de quererte de una forma que se sienta ligera cuando ya te pesó el día. Tal vez me quedarían palabras bonitas por decirte, pero me daría más gusto sentarme a tu lado y dejar que se te cierren los ojos. Hay una intimidad que me emociona tanto como cualquier cita. Que un día puedas llegar agotada, recargarte en mí y sentir que llegaste a un lugar donde siempre has tenido sitio. Quisiera hacer de nuestra vida un lugar así para los dos.',
      '{ella}, me gusta imaginar el instante en que se acaba el día y por fin tenemos tiempo de estar cerca, aunque estemos muy cansados para contárnoslo todo. Quedarnos ahí, con la cabeza uno contra el otro, sintiendo que mañana habrá tiempo para las palabras. Si hoy te alcanza apenas para abrir esta carta, de todas formas me emociona poder decirte algo. Hasta en las horas en que se te acaba la energía, me llena de ternura la persona que está en mis pensamientos.',
      'Cuando imagino lo que significa compartir la vida contigo, veo algo más sencillo de lo que podría decir en una gran declaración. Veo el sillón donde te haría espacio después de un día largo, la mano que te extendería desde el otro lado y las ganas de verte quedarte dormida junto a mí. Quiero que las cosas pequeñas vayan diciendo lo que siento por ti. Que hasta en un martes cansado puedas notar, en una cobija puesta con cuidado, cuánto me gusta tenerte cerca.',
      'Me conmueve que haya tanto de nosotros por delante que todavía cabe en una idea. Un día podremos cerrar la puerta al llegar y saber, por cómo se oye la respiración del otro, que ya bajó un poquito el peso de todo. Quizá solo nos demos un beso antes de dormir. A mí me haría feliz vivir esa escena muchas veces contigo. Hoy, si nos separa algo más que un cuarto, mi beso te llega en esta carta, con el mismo cariño con el que quisiera darte todos los demás.',
    ],
  },
  {
    w:'dudes de lo fuerte que eres',
    claves:['lo fuerte que eres','dudes de tu fuerza','dudas de tu fuerza','no te sientas fuerte'],
    textos:[
      'La fuerza que admiro en ti tiene mucho que ver con las ganas que pones en las cosas que de veras te importan. La encuentro en el cuidado con que dices algo difícil y en la confianza que hace falta para hacerte escuchar. También la veo cuando me dices que algo te supera. Quisiera seguir conociendo todos esos lados tuyos y ser alguien con quien puedas bajar la guardia. Me hace feliz que en el futuro que imagino podamos descansar juntos de todo lo que nos exige el resto del mundo.',
      'Admiro lo que hay en ti que vuelve a abrirse al cariño aun cuando el día te dejó con ganas de encerrarte. Me imagino la confianza de vernos atravesar tiempos distintos y poder acercarnos al otro con lo que traigamos encima. A veces habrá que esperar a que uno encuentre las palabras. Si te toca a ti buscarlas, quiero ser paciente. Te quiero tanto, {ella}, que me da ternura pensar en ese futuro donde me dejarías conocerte así, con todas las formas que tiene tu manera de ser fuerte.',
      'Si pudiera escribirte algo en la palma de la mano para que se quedara ahí, sería lo orgulloso que estoy de poder caminar contigo. Me impresiona que haya tanta delicadeza en la forma en que puedes defender lo que quieres. Quisiera verte cumplir todo lo que te hace ilusión, y quiero estar cerca también en los tramos en que sostener esa ilusión te cueste. Si alguna vez necesitas que yo te sostenga un poco a ti, me gustaría que me buscaras con la confianza de quien sabe que lo están esperando.',
      'Me gusta pensar que amar a alguien incluye encontrarle cosas admirables que esa persona apenas alcanza a ver. En ti hay una que me conmueve especialmente. Puedes tomarte en serio lo que sientes y dejar que eso cambie lo que haces, aunque te dé miedo quedarte sin una respuesta fácil. Cuando te digo que eres fuerte, pienso en esa parte de ti. Cuando te digo que te amo, pienso también en el privilegio de que me dejes sentarme contigo cuando te toca reconocer cuánto te ha costado.',
    ],
  },
  {
    w:'te sientas sola',
    claves:['te sientas sola','sientas soledad','te sientes sola'],
    textos:[
      'Si hoy sientes que a nadie le alcanza la mirada para encontrarte, quisiera que supieras cuánto me gusta poner atención en ti. Me quedaría escuchando hasta que llegaras a la parte que te cuesta explicar. A mí me importa entender cómo se siente el mundo desde donde tú estás, incluso cuando todo para mí se ve distinto. Hay una manera de decir «te amo» que se parece a eso. A tener ganas de conocer tu soledad de cerquita y hacerte compañía ahí, con todo el cuidado que pueda.',
      '{ella}, a veces quisiera que las palabras pudieran ocupar un asiento. Pondría estas al lado del tuyo para hacerte compañía hasta que yo pudiera llegar. Te dirían que muchas veces me dan ganas de conocer la parte del día que te guardas para ti, esa que parece demasiado sencilla para contarla. Mi cariño por ti tiene espacio para esas horas. Quiero que puedas hablarme de ellas y que al acabar todavía tengas ganas de quedarte un ratito, aunque sea para escuchar cómo respira el otro.',
      'Me gusta imaginar que un día vamos a tener un rincón donde quepan dos personas calladas sin que ninguna se sienta sola. Puede ser la orilla de la cama o un lado del sillón. Me importa más saber que podrías buscarme ahí y que te haría espacio con gusto. Si hoy se te antoja esa compañía, a mí se me antoja dártela. Quisiera poder voltearte a ver justo ahora y que en mi cara encontraras la alegría que me da que estés cerca, incluso si estamos pasando una tarde difícil.',
      'Cuando pienso en lo que significas para mí, me acuerdo de lo fácil que es desear tu compañía hasta para hacer algo que podría hacer solo. Escoger dónde sentarnos, buscar algo para cenar, escuchar los ruidos de afuera. Hay un cariño muy serio detrás de esas ganas tan sencillas. Quiero compartir las tardes buenas contigo y conocer cómo se sienten las otras cuando tienes un lugar al lado de alguien que te quiere. Si hoy pudiera, acercaría mi silla a la tuya y dejaría que el resto del día pasara ahí.',
    ],
  },
  {
    w:'tengas un mal día',
    nueva:true,
    claves:['mal dia','dia pesado','dia horrible'],
    textos:[
      'Si pudiera recoger el día de tus hombros al verte llegar, lo haría despacio, sin preguntarte todavía qué pasó. Primero me darían ganas de acercarme y de recibirte con el gusto de verte que siempre quiero que encuentres en mí. Ya sentados, podrías contarme cómo se te fue torciendo todo o dejarlo para otro día. A mí me ilusiona poder decirte, cuando haya días así en nuestra vida juntos, que todavía queda esta parte de la tarde y que me hace feliz compartirla contigo.',
      'Si hoy se te juntó todo, me gustaría guardar contigo un pedacito del día que sí se sintiera suave. Un ratito donde pudiera mirarte con cariño aunque tú acabaras de llegar de estar enojada con el mundo. Quisiera escuchar lo que te hizo pensar «ya estuvo» y darte chance de enojarte otro poco si todavía te nace. También eso cabe en lo que siento por ti. Te amo en las tardes fáciles y cuando, para terminar el día, se nos antoja hacerlo cerquita y dejando el mundo en paz un rato.',
      'Me gustaría que un día llegaras de malas y aun así, en cuanto me vieras, supieras que puedes sentarte junto a mí tal como vienes. Quizá tengas ganas de desahogarte y quizá de mirar al techo con mi mano entre las tuyas. Me llena de ternura pensar que puedes confiarme ambas cosas. Si te hace falta un lugar así ahorita, {ella}, recíbeme en estas palabras como me gustaría que me recibieras cuando te voy a abrazar. Con tiempo para acomodarnos y todo lo demás pendiente.',
      'Hay una manera en que me gustaría ir haciéndome parte de tu vida. Ser la persona a la que puedas decirle que el día te trató mal y que te escuche con la misma atención con que escucha tus buenas noticias. Es tu día, y por eso me importa enterarme de cómo te fue de verdad. Si después tenemos ganas de cambiar de tema, me haría feliz que la tarde se nos acabara en una plática cualquiera, nomás por el gusto de estar juntos y dejar que baje el coraje.',
    ],
  },
  {
    w:'estés feliz y quieras celebrar',
    nueva:true,
    claves:['quieras celebrar','tengas ganas de celebrar','feliz y quieras festejar'],
    textos:[
      'La alegría te queda tan bien que me gustaría verte quedarte en ella un rato largo. Quiero escucharte contar qué pasó, incluyendo la parte en que se te salió la sonrisa antes de decirme por qué. Me hace feliz pensar en cuántas veces nos va a tocar celebrar cosas distintas. Unas harán mucho ruido y otras cabrán en dos personas abrazadas, contentas de haberse encontrado al final del día. Si pudiera celebrar esta contigo ahora mismo, empezaría por mirarte a los ojos para que vieras lo contento que me pone tu felicidad.',
      'Cuando te emociona algo, hasta lo que pasó antes de llegar a la buena noticia se vuelve interesante en tu voz. Me gusta esa parte de quererte, tener la curiosidad suficiente para escuchar todo el camino y emocionarme otra vez contigo cuando llegas al final. A mí me alegra la idea de compartir contigo muchos de esos ratos. Si hoy pudiera elegir cómo festejar, te diría que quisiera verte mientras me lo cuentas. Lo demás, desde la música hasta a quién le toca el primer pedazo de postre, lo podemos improvisar.',
      'Quisiera que el futuro nos agarre celebrando hasta lo que cada uno creía que le daría pena celebrar. Imagino que alguno de los dos sonríe como si no quisiera ocupar mucho espacio y que el otro se da cuenta y se acerca a abrazarlo. A mí me dan ganas de ser quien te haga ese espacio, {ella}. Que puedas contarme lo que te puso contenta con todo el orgullo, la risa y los detalles que se te salgan. Me enamora verte disfrutar las cosas que te hacen bien.',
      'Si te tuviera enfrente, me gustaría decirte «qué gusto verte así» antes de que nos ganaran las ganas de abrazarnos. Me llega algo muy profundo cuando pienso que de todas las alegrías que puedas encontrar, habrá algunas que elijas venir a contarme. Quiero tener tiempo para recibirlas y ganas de festejarlas contigo. Te amo, y una de mis partes favoritas de ese amor es que tu felicidad me importa por sí sola. Ojalá hoy te dure lo suficiente para que hasta se te olvide la hora pensando en lo bonito que se siente.',
    ],
  },
  {
    w:'estés nerviosa por algo importante',
    nueva:true,
    claves:['estes nerviosa','te sientas nerviosa','tengas nervios'],
    textos:[
      'Antes de ese momento que tanto te importa, quisiera estar cerquita de ti. Me imagino el apretón de manos que podríamos darnos cuando todo lo que queda es que te toque entrar. Me da orgullo que te permitas querer algo lo suficiente para sentir nervios al ir por ello. Ojalá pueda abrazarte al salir y escuchar cómo te fue desde lo que tú sentiste. Sea cual sea el primero de los detalles que me cuentes, quiero mirarte con todo el cariño que traía desde antes de que empezara.',
      '{ella}, quiero que entre nosotros haya lugar para contarnos lo que esperamos de las cosas antes de saber cómo van a salir. Me da ternura pensar en ti esperando que llegue ese momento, entre las ganas de que ya pase y las ganas de que te dé otro ratito. Si pudiera estar ahí, me gustaría quedarme contigo en esa espera. Después te buscaría con los mismos brazos, con el mismo gusto por verte. Estoy enamorado de ti en todo ese tiempo, incluso antes de que tengas alguna noticia que darme.',
      'Hay una parte de verte hacer cosas que te importan que me emociona mucho. Puedo alcanzar a ver cuánto significan para ti por la forma en que me las cuentas, y me conmueve que me dejes acompañarte en lo que se siente ir hacia ellas. Si hoy estás a punto de dar ese paso, a mí se me antoja estar del otro lado de la puerta cuando vuelvas. Quiero saber qué pasó y cómo te trataste a ti misma mientras pasaba. Quiero estar cerca cuando puedas volver a respirar profundo.',
      'Si te digo que pienso en ti en este momento, me quedo un poco corto. También me dan ganas de saber qué se te atraviesa por la cabeza cuando faltan pocos minutos, de ver cuándo ya te dio el impulso de acercarte y de acompañarte cuando te toque volver. Amo enterarme de lo que te importa porque me acerca a ti, aunque respete que ese momento es tuyo. Me encantará que después podamos juntarnos y que me cuentes lo que solo tú alcanzaste a ver desde donde estabas.',
    ],
  },
  {
    w:'nos peleemos',
    nueva:true,
    claves:['nos peleemos','nos hayamos peleado','despues de una pelea','nos enojemos'],
    textos:[
      'Cuando nos enojamos, me duele pensar que tal vez te quedaste sintiendo que tu parte de la historia no llegó hasta mí. Quiero hacer tiempo para escucharla bien y reconocer lo que hice si te lastimó. Te amo, y le tomo el peso a ese amor también cuando me toca admitir que me equivoqué. Me gustaría que a la larga nos sintiéramos con más libertad de decirnos las cosas difíciles, porque hemos aprendido a recibirlas con cuidado. Hoy quiero comenzar por preguntarte cómo se sintió para ti y escuchar lo que me digas.',
      'Si esta vez necesitas quedarte a cierta distancia de mí, me importa cuidar ese espacio. Quiero poder decirte que te quiero sin ponerte prisa por responderme y estar dispuesto a esperar a que podamos hablar con calma. Cuando llegue ese rato, me gustaría entender qué palabras mías te dolieron y qué puedo hacer distinto. Lo que sueño contigo merece atención en un día así. Quiero construir una confianza que se note en cómo te escucho después de una pelea, incluso cuando entendernos toma más tiempo del que yo imaginaba.',
      '{ella}, si alguna vez te pido perdón, quiero ser capaz de decirte por qué con claridad y de mostrarte con lo que haga después que sí te escuché. Hay algo en el futuro contigo que me importa tanto como las partes que me llenan de ilusión. Que podamos decirnos «eso me dolió» y que al otro le importe lo suficiente para sentarse a entenderlo. Si hoy nos toca eso, quisiera tomarme mi tiempo y darte el tuyo. El amor que siento por ti también merece que aprenda a sostener estas conversaciones.',
      'Quisiera volver a sentarme frente a ti cuando podamos hablar y dejarte terminar hasta la parte que creas que me va a incomodar. Quiero merecer que me sigas contando lo que sientes, con la libertad de señalar lo que yo hice mal. Al pensar en quedarme a tu lado, pienso en escuchar con la misma atención cuando me dices que te lastimé y cuando me dices que me quieres. Si al final podemos acercarnos, me dará gusto. Mientras llegamos ahí, quiero tratarte con toda la ternura que quepa entre nosotros.',
    ],
  },
  {
    w:'estés enferma',
    nueva:true,
    claves:['estes enferma','te sientas enferma','te enfermes'],
    textos:[
      'Ahora mismo quisiera estar cerca de tu cama, con permiso de asomarme y decirte bajito que te quiero. Si te pesaran los ojos, me daría gusto quedarme en silencio mientras vuelves a dormirte. A veces me pregunto cómo se va a ver lo que siento por ti en nuestra vida de todos los días. Seguro se va a ver mucho en lo que hago con mis manos. En acomodarte la cobija sin despertarte y en arrimarme lo suficiente para que el primer saludo al despertar te encuentre acompañada.',
      'Me da ternura pensar en la confianza que se necesita para dejar que alguien te vea toda desvelada, con ganas de meterte otra vez en la cama en cuanto te levantaste. Si me dejas estar cerquita cuando te sientes así, quiero acompañarte con cuidado y con el mismo gusto de verte que en cualquier otro día. Quiero el futuro en que hasta una tarde de hablar bajito junto a ti sea parte de nuestra historia. Si ahorita pudiera estar ahí, {ella}, te daría un beso en la frente y me quedaría cerca.',
      'Si hoy te sientes enferma, yo quisiera que pudieras llamarme con la confianza de que estar a tu lado me nace. Hay algo profundamente bonito en que alguien te deje ver cómo le va en un día en que trae poquitas ganas de hacer nada. Podría sentarme a tu lado y alegrarme con solo oírte decir que ya encontraste cómo acomodarte. Te amo en escenas tan sencillas como esa. Y me gustaría que dentro de muchos años nos siguiéramos buscando con la misma naturalidad para cuidarnos cuando haga falta.',
      'A veces decirte «ojalá te sientas mejor» me sabe a poco porque quisiera acompañarte en el rato que hay antes. Estar donde puedas verme al abrir los ojos y quedarme leyendo o mirando por la ventana mientras descansas. Me gustaría que el cariño se sintiera así, como algo que sigue ahí mientras el tiempo pasa despacio. Hay una parte de mí que ya tiene muchas ganas de compartir contigo esos cuidados cotidianos. Por hoy van en esta carta mis ganas de verte y toda mi ternura para la mujer que amo.',
    ],
  },
  {
    w:'sea de noche y no estemos juntos',
    nueva:true,
    claves:['de noche y no estemos juntos','pases la noche lejos','sea de noche y estemos lejos'],
    textos:[
      'A esta hora me entra una especie de nostalgia por las noches que todavía nos faltan. Pienso en poder apagar la luz y quedarme con ganas de decirte una cosa más aunque sepa que mañana vas a seguir ahí. Quisiera conocer ese silencio contigo, el de dos personas que ya pueden dejar para después cualquier cosa y arrimarse porque se les antojó. Por hoy te digo buenas noches desde donde estoy, {ella}. Si las palabras pudieran recorrer la distancia que queda, las mandaría despacito para que llegaran como un beso.',
      'Me haces falta de una forma distinta cuando todo alrededor se va callando. Es como si de pronto se abriera un espacio para la voz que más me gustaría oír. Querría preguntarte qué pensaste al apagar la luz, y escucharte aun si lo que me cuentas parece de lo más normal. Me gusta imaginar que un día podremos empezar esa plática en la oscuridad y retomarla al despertar. Hasta entonces te voy a extrañar un ratito antes de dormir, con mucho gusto de saber a quién tengo tantas ganas de ver.',
      'En noches como esta me encantaría poder estirar el brazo y encontrarte. Sentir primero que estás despierta por cómo te acercas y después que te acomodas otra vez porque ya te cayó el sueño. Tal vez alcanzaría a decirte «te amo» justo antes de que te durmieras. Tal vez me quedaría con las ganas para mañana. Me conmueve imaginar las veces que podríamos compartir esa duda tan chiquita si la vida nos va acercando como espero. Por esta noche, mi amor, te lo dejo escrito para que sí te alcance.',
      'Hay algo muy bonito en quererte aun cuando cada quien está por cerrar el día en un lugar distinto. A la hora de pensar en mañana, me nace hacerte espacio sin saber todavía a qué hora podré oírte. Me ilusiona que un día podamos acostarnos a platicar de cómo nos fue y se nos haga tarde porque nos seguimos contando cosas. Mientras llega ese futuro, me gusta imaginar lo que te diría justo antes de apagar la luz. Te diría que me hace muy feliz haberme enamorado así de ti.',
    ],
  },
  {
    w:'necesites un abrazo',
    nueva:true,
    claves:['necesites un abrazo','quieras un abrazo','te haga falta un abrazo'],
    textos:[
      'Si yo pudiera abrazarte en este momento, me tomaría un segundo para agradecer que puedo tenerte tan cerca. Me gusta imaginar el instante en que dejas caer los hombros porque ya encontraste dónde quedarte. Querría abrazarte con espacio para que te acomodes y con todas las ganas de que sepas lo feliz que me hace tenerte ahí. Si el abrazo se nos hiciera largo, a mí me daría gusto. A veces necesito todo ese tiempo para decirte sin palabras cuánto te quiero, {ella}.',
      'Te abrazaría por detrás si estuvieras mirando por la ventana, o de frente si tuviera ganas de verte la cara antes de acercarme. Hoy creo que elegiría lo segundo. Después me quedaría con la cara pegada a tu pelo, esperando ese suspiro que sale cuando ya nos acomodamos. Me cuesta escribirlo sin extrañarte más. Te amo con esas ganas concretas de estar cerquita, y me da mucha ilusión pensar que nos quedan años por delante para aprender cómo quiere abrazar el otro según el día que haya tenido.',
      'Hay abrazos que me gustaría poder prolongar sin que nadie nos espere en ninguna parte. Poder sentir que tienes tiempo de recargarte y que yo tengo tiempo de darme cuenta otra vez de lo mucho que significas para mí. Si algún día vivimos juntos, quisiera que nos sigamos buscando así, aunque acabemos de cruzarnos en la casa. Que todavía se haga un pequeño silencio cuando nos tenemos entre los brazos y que, de vez en cuando, alguno termine riéndose de que el otro todavía no lo suelta.',
      'Imagino que me dices «abrázame» y que empiezo a sonreír por lo mucho que me gusta que puedas pedírmelo. Me acercaría despacio, con la cara a la altura de la tuya y con la intención de que ese momento dure cuanto lo quieras. Si al soltarme todavía me quedo con las manos cerca de tus hombros, es porque me cuesta tantito dejar de abrazarte. Hay cosas que creo que ni una vida juntos me va a quitar. Una de ellas son estas ganas de quedarme un segundo más contigo.',
    ],
  },
  {
    w:'extrañes tu casa',
    nueva:true,
    claves:['extranes tu casa','extranes tu hogar','te haga falta tu casa'],
    textos:[
      'Quisiera escucharte decir qué extrañas de tu casa con palabras que a lo mejor solo tú sabrías escoger. Me da curiosidad el detalle que primero aparece cuando la piensas. Tal vez es un sonido o una manera en que entraba la luz. Me gusta que exista un lugar en tu historia que pueda ir conociendo por cómo se te mueve la voz al hablar de él. Y si algún día hacemos un hogar juntos, quisiera que cupieran ahí todas las cosas que todavía te hacen sentir cerquita del tuyo.',
      'Hay una ternura especial en que me cuentes qué se siente extrañar tu casa. Me puedo imaginar lo mucho que para ti significa algo que a otra persona le parecería un detalle. Quisiera escucharte con calma y dejar que me expliques por qué vuelve tanto a tu cabeza. {ella}, cuando sueño con hacer una casa contigo, imagino que habrá tiempo de reconocer nuestras historias en las cosas que elegimos poner cerca. Me dan ganas de compartir ese espacio con todo lo que tú traigas de tu vida.',
      'Si hoy tuvieras esa puerta enfrente y pudieras abrirla, me gustaría saber qué es lo primero que te darían ganas de mirar. Quiero conocer esas cosas porque me ayudan a conocerte a ti, aunque lo que me cuentes me quede un poquito lejos. Puedo quererte también cuando te gana la nostalgia y darte un lugar entre mis brazos para que la sientas entera. Algún día quisiera poder oírte hablar de tu casa mientras estamos sentados en un lugar del que también podamos decir, felices, que es nuestro.',
      'Me conmueve que la palabra «casa» pueda traerte de golpe un mundo entero. Cuando me lo quieras contar, quiero escuchar desde la primera cosa que te venga a la cabeza hasta la que creías que habías olvidado. Amar a alguien tiene ratos así, de entender cuánto hay en ella que viene de lugares a los que solo se puede entrar de su mano. Me hace ilusión que podamos compartir el futuro y seguir trayendo a él los pedacitos de vida que nos dieron ganas de quedarnos en alguna parte.',
    ],
  },
  {
    w:'logres algo',
    nueva:true,
    claves:['logres algo','consigas algo','cumplas una meta','logres una meta'],
    textos:[
      'Me habría encantado verte la cara en el segundo en que supiste que lo habías logrado. Me imagino una mezcla de orgullo y sorpresa que me daría ganas de abrazarte hasta que te diera risa. Me alegra que hayas llegado ahí y tengo ganas de oírte contar qué se sintió desde dentro. Hay escenas de nuestro futuro que me dan mucha emoción, y esta es una de ellas. Tú con ganas de hablar de lo que acabas de conseguir y yo feliz de escuchar hasta lo último.',
      'Quisiera preguntarte de qué parte te sientes más orgullosa y oírte nombrarla con tus palabras. Me interesa lo que decidiste hacer a tu manera y lo que te animaste a intentar a pesar de las dudas. Admiro la persona que eres cuando algo te importa tanto. {ella}, qué afortunado me siento de querer a alguien cuyas ganas me dan curiosidad y orgullo, de poder celebrarte por lo que quisiste para ti. Si estuviéramos juntos, hoy te robaría un beso en mitad de la historia y después te pediría que siguieras contando.',
      'Me da alegría la idea de que un día volvamos a hablar de esto y te acuerdes de cómo se sintió haberlo conseguido. Yo querría acordarme de tu voz al contármelo, de lo que te hizo sonreír y de lo que todavía te parecía increíble. Me ilusiona la vida a tu lado porque tiene espacio para celebrar lo que cada quien conquista por su cuenta. A mí me encantaría estar cerca para aplaudirte y, en cuanto podamos, darte un abrazo de esos que dicen «mira todo lo que hiciste».',
      'De todo lo que me gustaría decirte al verte conseguir algo tuyo, lo primero quizá sería cuánto me gusta verte orgullosa de ti. En tu alegría puedo alcanzar a ver la importancia que tuvo para ti llegar hasta aquí, y me da mucho cariño que quieras compartirla conmigo. Yo también celebro que sigas encontrando cosas que deseas y motivos para ir tras ellas. Quiero vivir contigo un amor donde tengamos el tiempo de preguntarnos, con mucha curiosidad y unas ganas enormes de festejar, qué nos ilusiona hacer después.',
    ],
  },
  {
    w:'llueva',
    nueva:true,
    claves:['llueva','este lloviendo','caiga la lluvia'],
    textos:[
      'La lluvia me da ganas de estar a tu lado viendo por la ventana, con el gusto de tener el mismo plan aunque el cielo haya cambiado el de todo el mundo. Quisiera que me contaras lo primero que se te ocurra y acercarme a ti mientras lo dices. Cuando pienso en un futuro juntos, me imagino una tarde así, con tiempo para ir hablando de cualquier cosa y para interrumpirnos con un beso. Y me da ternura que, aun con el ruido de la lluvia, lo más bonito de la escena sería oírte cerca.',
      'Si nos sorprendiera un aguacero y acabáramos refugiados donde se pudiera, creo que me daría risa vernos intentando conservar algo de dignidad mientras nos escurre el pelo. Después de un rato, quizá me acercaría con el pretexto del frío y acabaría diciéndote que me gustas mucho. Hay tantas formas de imaginar una tarde contigo, {ella}, y me enamora que una de mis favoritas sea tan sencilla y tan poco conveniente. Podría quedarme ahí a esperar que escampe y al mismo tiempo desear que no se apure.',
      'Qué ganas de que nos toque una noche de lluvia cuando ya estemos juntos y sea posible quedarnos donde estamos. Poder escuchar caer el agua, acercarte mi mano y saber que el tiempo de estar contigo todavía no se acaba. Quisiera compartir contigo esa clase de abundancia, la de tener una noche entera para decirnos un par de cosas sencillas y luego quedarnos callados. Te amo. Y en un día como este me dan ganas de decírtelo pegadito a ti, para que nunca haga falta levantar la voz.',
      'Hoy se me antoja encontrarme contigo mientras llueve y caminar cerquita para compartir el mismo paraguas. Apuesto a que alguno acabaría con un hombro mojado por intentar tapar al otro. Me da ternura imaginar que al llegar a donde vayamos nos daríamos cuenta y nos daría risa. Sueño con tener cerca tu forma de cuidar en tantas escenas como esa y con hacerte sentir lo mismo. La lluvia de hoy me dejó pensando en lo contento que me pondría descubrir, al quitarme la chamarra mojada, que te tengo al lado.',
    ],
  },
  {
    w:'te sientas insegura de tu cuerpo',
    nueva:true,
    claves:['insegura de tu cuerpo','insegura con tu cuerpo','no te guste tu cuerpo'],
    textos:[
      'Cuando pienso en estar cerca de ti, pienso en la ternura con la que quisiera acercarme a tu cuerpo. Me gustan las manos que puedo tomar si tú quieres, la cara que me permite saber cómo estás y el gusto de sentirte junto a mí. Quiero que tengas espacio conmigo para decir qué te gusta y qué te hace sentir incómoda. En los días en que mirarte te cuesta, quisiera seguir mereciendo que me cuentes cómo te sientes. Te amo con el deseo de que estar conmigo se sienta cada vez más libre.',
      '{ella}, quisiera que cuando estés conmigo tengas la calma suficiente para olvidarte un rato de cómo te ves, si es lo que necesitas. Ojalá puedas reírte a gusto, hacerte bolita en el sillón o buscar mi mano con toda confianza. Me encanta pensar en esa comodidad nuestra que se va haciendo de estar juntos y cuidar lo que al otro le importa. Cuando te digo que quiero estar cerca de ti, pienso en que puedas dejarte ver solo hasta donde tú quieras y sentir cariño en mi forma de mirarte.',
      'Me gustaría estar contigo en un día así de la manera que a ti te haga sentir más acompañada. Podría sentarme a tu lado, hablar de lo que traes en la cabeza o quedarme cerquita en silencio. Si te dan ganas de pedirme un abrazo, quiero que sientas que tú decides cómo. A mí me conmueve pensar en la intimidad de poder tratarnos con ese cuidado. Quisiera seguir aprendiendo qué cosas te hacen sentir en confianza, porque me da gusto que te sientas a salvo al ser tú conmigo.',
      'Cuando me dejas acercarme a ti, pienso en la suerte de compartir algo tan íntimo como el calor que se siente al recargarnos uno contra el otro. Me entra un cariño enorme por ti y por la confianza que puede crecer cuando nos escuchamos también con el cuerpo. A veces el amor que quiero darte se parece mucho a preguntar dónde te sientes cómoda y quedarme ahí. Si hoy te sientes insegura, puedes contarme lo que pasa. Me importa cómo te sientes cuando estamos juntos, porque quiero que ese lugar sea tuyo también.',
    ],
  },
  {
    w:'empieces algo nuevo',
    nueva:true,
    claves:['empieces algo nuevo','comiences algo nuevo','inicies algo nuevo','primer dia de algo'],
    textos:[
      'Me ilusiona que te hayas dado permiso de empezar algo nuevo, con todo lo que eso mueve en un día y en una vida. Quisiera escuchar qué fue lo que te llamó la atención y qué te imaginas que puede pasar si le das tiempo. Admiro la curiosidad con que te puedes acercar a una parte del mundo que todavía no conoces. Me da gusto que nuestro futuro incluya todas esas personas que podemos llegar a ser mientras seguimos eligiendo conocernos. Aquí estoy, con ganas de oír la primera página cuando te nazca contarla.',
      'Al pensar en ti el primer día de algo nuevo, me gustaría poder preguntarte cómo te sentiste al llegar y verte mientras encuentras las palabras. Seguro habrá un detalle que te haga reír o algo que te sorprenda de ti misma. A mí me encantaría enterarme. {ella}, qué bonito querer a alguien a quien todavía le faltan tantas cosas por descubrir de sí misma. Yo deseo acompañarte de una forma que te deje espacio para cambiar y que nos siga dando ganas de buscarnos para contarnos quiénes somos ahora.',
      'Te veo al principio de algo y me da una mezcla de orgullo y curiosidad por lo que te espera. Puede que con el tiempo me cuentes que una cosa chiquita de hoy acabó cambiando por completo cómo imaginabas el resto. A mí me ilusiona poder escuchar ambas versiones de la historia. Quererte se parece mucho a eso para mí, a tener ganas de estar en el presente contigo y sentir curiosidad por la persona que vas a ser cuando la vida te haga otras preguntas.',
      'Si algún día miramos juntos lo que hemos ido haciendo con nuestra vida, quisiera que hubiera muchos comienzos tuyos que te dé gusto recordar. Que puedas reconocer qué ganas te trajeron hasta ahí y sentir lo a gusto que estabas eligiendo algo para ti. Me emociona imaginar un futuro donde podamos acompañarnos en esas decisiones y también darnos libertad. Por hoy, qué gusto pensar que vas a descubrir otra parte de ti. Yo me quedo con todas las ganas de conocerte ahí, de escucharte y de seguir enamorándome mientras cambias.',
    ],
  },
  {
    w:'sea Navidad',
    nueva:true,
    abre:'12-25',
    claves:['sea navidad','llegue navidad','navidad'],
    textos:[
      'Feliz Navidad, {ella}. Hoy quisiera estar contigo en uno de esos ratitos que hacen la fiesta: cuando ya se acabó la cena, alguien sigue platicando en la mesa y tú te recargas en mí sin decir nada. No necesito más regalo que ese. Pero si pudiera darte algo, te daría la certeza de que este año fuiste lo mejor que me pasó, y de que cada vez que algo bonito me sucedía, lo primero que quería era contártelo a ti. Gracias por dejarme quererte. Ojalá hoy comas rico, te rías mucho y te acuerdes de mí aunque sea un ratito entre los abrazos.',
      'Me gusta imaginar cómo será una Navidad con nuestras propias costumbres: la cena que se nos quema un poquito, el arbolito que decoramos discutiendo dónde va cada esfera, la película que juramos ver completa y en la que acabamos dormidos. Mientras llega, quiero que sepas que hoy pienso en ti con muchísimo cariño. Eres mi lugar favorito, en esta fecha y en todas. Feliz Navidad, mi amor.',
    ],
  },
  {
    w:'empiece el año nuevo',
    nueva:true,
    abre:'01-01',
    claves:['empiece el ano nuevo','empiece el ano','ano nuevo'],
    textos:[
      'Feliz año nuevo, {ella}. Antes de pedir deseos para el año que empieza, quiero dar gracias por el que se fue, porque en él estuviste tú. Me quedo con las pláticas largas, con las veces que me hiciste reír cuando no tenía ganas y con todo lo que aprendí queriéndote. Para este año no te prometo que todo salga perfecto, pero sí que voy a estar: para celebrar lo bueno, para acompañarte en lo difícil y para seguir eligiéndote todos los días. Que este año nos encuentre todavía más juntos.',
      'Hoy todo el mundo hace su lista de propósitos, así que te dejo la mía. Quiero abrazarte más seguido y por más tiempo. Quiero aprender a escucharte todavía mejor. Quiero que cumplamos al menos uno de los planes que tenemos guardados. Y quiero seguir siendo alguien con quien te sientas en casa. Gracias por un año más a tu lado, {ella}. Lo que venga, que nos toque juntos.',
    ],
  },
];

/* Cartas con fecha: «abre» (MM-DD) se vuelve la próxima fecha en que puede abrirse. */
function proximaApertura(mesDia,hoy=DK(MXD())){
  if(!/^\d\d-\d\d$/.test(mesDia||''))return '';
  const anio=+hoy.slice(0,4), fecha=anio+'-'+mesDia;
  return fecha>=hoy?fecha:(anio+1)+'-'+mesDia;
}
const fechaValida=f=>/^\d{4}-\d\d-\d\d$/.test(f||'');
const fechaCarta=f=>+f.slice(8)+' de '+MESN[+f.slice(5,7)-1];
// Una carta con fecha que ya se abrió se guarda en «Cartas archivadas»; las que no tienen fecha siguen a la vista.
const cartaArchivada=x=>fechaValida(x?.f)&&!!x.o;
const cartaSellada=(x,hoy=DK(MXD()))=>fechaValida(x?.f)&&hoy<x.f;

function normalizarCuando(texto){
  return String(texto??'').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')
    .replace(/[^a-z0-9]+/g,' ').trim();
}

function cartaBiblioteca(cuando){
  const texto=normalizarCuando(cuando).replace(/^abrela cuando /,'');
  const exacta=CARTAS_BIBLIOTECA.find(carta=>normalizarCuando(carta.w)===texto);
  if(exacta)return exacta;
  const frase=' '+texto.replace(/\b(?:muy|tan|realmente|bastante) /g,'')+' ';
  const candidatas=CARTAS_BIBLIOTECA.filter(carta=>carta.claves.some(clave=>frase.includes(' '+clave+' ')));
  return candidatas.length===1?candidatas[0]:undefined;
}

function girarCarta(id,lector,versiones,giros,{pv,primera}){
  if(versiones.length<2)return versiones[0];
  const clave='carta-giro:'+id;
  const local=giros.get(clave)||{};
  let guardado;
  if(!pv){
    try{guardado=JSON.parse(localStorage.getItem(clave))}catch(e){}
  }
  const anterior=guardado?.[lector]??local[lector];
  const indice=(!pv&&primera)||!Number.isSafeInteger(anterior)||anterior<0?0:anterior%versiones.length;
  const siguiente={...local,...guardado,[lector]:(indice+1)%versiones.length};
  giros.set(clave,siguiente);
  if(!pv){
    try{localStorage.setItem(clave,JSON.stringify(siguiente))}catch(e){}
  }
  return versiones[indice];
}
