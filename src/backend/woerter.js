// Wortschatz nach Thema und Niveau.
// Aufbau: woerter[thema][niveau] = Liste von Wörtern

const w = (spanisch, deutsch, beispiel, beispiel_deutsch) => ({
  spanisch,
  deutsch,
  beispiel,
  beispiel_deutsch,
});

export const NIVEAUS = ["A1", "A2", "B1", "B2", "C1", "C2"];

export const woerter = {
  Restaurant: {
    A1: [
      w("la cuenta", "die Rechnung", "La cuenta, por favor.", "Die Rechnung, bitte."),
      w("el camarero", "der Kellner", "El camarero trae el menú.", "Der Kellner bringt die Speisekarte."),
      w("la mesa", "der Tisch", "Una mesa para dos, por favor.", "Einen Tisch für zwei, bitte."),
    ],
    A2: [
      w("reservar", "reservieren", "Quiero reservar una mesa para esta noche.", "Ich möchte für heute Abend einen Tisch reservieren."),
      w("el plato del día", "das Tagesgericht", "¿Cuál es el plato del día?", "Was ist das Tagesgericht?"),
      w("la propina", "das Trinkgeld", "En España la propina no es obligatoria.", "In Spanien ist Trinkgeld keine Pflicht."),
    ],
    B1: [
      w("recomendar", "empfehlen", "¿Qué nos recomienda usted?", "Was empfehlen Sie uns?"),
      w("la alergia", "die Allergie", "Tengo alergia a los frutos secos.", "Ich bin allergisch gegen Nüsse."),
      w("estar en su punto", "genau richtig gegart sein", "La carne está en su punto.", "Das Fleisch ist genau richtig gegart."),
    ],
    B2: [
      w("quejarse", "sich beschweren", "Si la comida está fría, deberías quejarte al camarero.", "Wenn das Essen kalt ist, solltest du dich beim Kellner beschweren."),
      w("invitar", "einladen (die Rechnung übernehmen)", "Esta vez invito yo, que tú pagaste la última vez.", "Diesmal lade ich ein, du hast letztes Mal bezahlt."),
      w("la sobremesa", "das gemütliche Beisammensitzen nach dem Essen", "En España la sobremesa puede durar horas.", "In Spanien kann das Beisammensitzen nach dem Essen Stunden dauern."),
    ],
    C1: [
      w("el maridaje", "die Weinbegleitung", "El sumiller nos sugirió un maridaje perfecto para el pescado.", "Der Sommelier schlug uns eine perfekte Weinbegleitung zum Fisch vor."),
      w("de rechupete", "super lecker (ugs.)", "Esta paella está de rechupete.", "Diese Paella ist super lecker."),
      w("quedarse con hambre", "nicht satt werden", "Las raciones eran tan pequeñas que nos quedamos con hambre.", "Die Portionen waren so klein, dass wir nicht satt wurden."),
    ],
    C2: [
      w("ponerse las botas", "sich den Bauch vollschlagen", "En la boda nos pusimos las botas.", "Auf der Hochzeit haben wir uns den Bauch vollgeschlagen."),
      w("el comensal", "der Tischgast", "Los comensales elogiaron la sutileza de los sabores.", "Die Tischgäste lobten die Feinheit der Aromen."),
      w("pagar a escote", "die Rechnung zu gleichen Teilen teilen", "Como siempre, pagamos a escote.", "Wie immer teilen wir die Rechnung zu gleichen Teilen."),
    ],
  },

  Schule: {
    A1: [
      w("el profesor", "der Lehrer", "El profesor habla despacio.", "Der Lehrer spricht langsam."),
      w("el cuaderno", "das Heft", "Abro mi cuaderno.", "Ich öffne mein Heft."),
      w("la clase", "der Unterricht", "La clase empieza a las ocho.", "Der Unterricht beginnt um acht."),
    ],
    A2: [
      w("los deberes", "die Hausaufgaben", "Hoy tengo muchos deberes de matemáticas.", "Heute habe ich viele Mathe-Hausaufgaben."),
      w("el examen", "die Prüfung", "Mañana tenemos un examen de inglés.", "Morgen haben wir eine Englischprüfung."),
      w("el recreo", "die Pause", "En el recreo jugamos al fútbol.", "In der Pause spielen wir Fußball."),
    ],
    B1: [
      w("aprobar", "bestehen", "Espero aprobar el examen final.", "Ich hoffe, die Abschlussprüfung zu bestehen."),
      w("suspender", "durchfallen", "Si no estudias, vas a suspender.", "Wenn du nicht lernst, fällst du durch."),
      w("la nota", "die Note", "Saqué una buena nota en historia.", "Ich habe in Geschichte eine gute Note bekommen."),
    ],
    B2: [
      w("repasar", "den Lernstoff wiederholen", "Antes del examen conviene repasar los apuntes.", "Vor der Prüfung sollte man die Mitschriften wiederholen."),
      w("los apuntes", "die Mitschrift", "¿Me prestas tus apuntes de ayer?", "Leihst du mir deine Mitschrift von gestern?"),
      w("hacer novillos", "schwänzen", "Hacer novillos tiene consecuencias.", "Schwänzen hat Folgen."),
    ],
    C1: [
      w("empollar", "büffeln (ugs.)", "Me pasé el fin de semana empollando para el examen.", "Ich habe das ganze Wochenende für die Prüfung gebüffelt."),
      w("el rendimiento escolar", "die schulische Leistung", "El rendimiento escolar mejora cuando los alumnos duermen bien.", "Die schulischen Leistungen werden besser, wenn die Schüler gut schlafen."),
      w("la asignatura pendiente", "die offene Baustelle (wörtl. das nicht bestandene Fach)", "Las matemáticas siguen siendo mi asignatura pendiente.", "Mathe ist immer noch meine offene Baustelle."),
    ],
    C2: [
      w("el abandono escolar", "der Schulabbruch", "El abandono escolar temprano sigue siendo un reto.", "Der frühe Schulabbruch bleibt eine Herausforderung."),
      w("la escolarización obligatoria", "die Schulpflicht", "La escolarización obligatoria abarca hasta los dieciséis años.", "Die Schulpflicht reicht bis zum Alter von sechzehn Jahren."),
      w("ser un cerebrito", "ein Überflieger sein (ugs.)", "Siempre fue un cerebrito, pero nunca presumía de ello.", "Er war immer ein Überflieger, gab aber nie damit an."),
    ],
  },

  Arbeit: {
    A1: [
      w("trabajar", "arbeiten", "Trabajo de lunes a viernes.", "Ich arbeite von Montag bis Freitag."),
      w("la oficina", "das Büro", "Trabajo en una oficina.", "Ich arbeite in einem Büro."),
      w("el jefe", "der Chef", "Mi jefe es simpático.", "Mein Chef ist nett."),
    ],
    A2: [
      w("la reunión", "die Besprechung", "La reunión es a las diez.", "Die Besprechung ist um zehn."),
      w("el compañero de trabajo", "der Arbeitskollege", "Como con mis compañeros de trabajo.", "Ich esse mit meinen Arbeitskollegen zu Mittag."),
      w("el horario", "die Arbeitszeit", "Tengo un horario flexible.", "Ich habe flexible Arbeitszeiten."),
    ],
    B1: [
      w("las prácticas", "das Praktikum", "Estoy haciendo prácticas en una empresa de software.", "Ich mache ein Praktikum in einer Softwarefirma."),
      w("la entrevista de trabajo", "das Vorstellungsgespräch", "Mañana tengo una entrevista de trabajo.", "Morgen habe ich ein Vorstellungsgespräch."),
      w("el sueldo", "das Gehalt", "El sueldo no está mal, pero trabajo muchas horas.", "Das Gehalt ist nicht schlecht, aber ich arbeite viele Stunden."),
    ],
    B2: [
      w("el plazo", "die Frist", "Tenemos que entregar el proyecto antes de que termine el plazo.", "Wir müssen das Projekt abgeben, bevor die Frist abläuft."),
      w("teletrabajar", "im Homeoffice arbeiten", "Teletrabajo dos días a la semana.", "Ich arbeite zwei Tage pro Woche im Homeoffice."),
      w("el ascenso", "die Beförderung", "Si sigues así, te darán un ascenso.", "Wenn du so weitermachst, wirst du befördert."),
    ],
    C1: [
      w("estar quemado", "ausgebrannt sein", "Después de tantas horas extra, estoy quemado.", "Nach so vielen Überstunden bin ich ausgebrannt."),
      w("delegar", "delegieren", "Un buen jefe sabe delegar tareas.", "Ein guter Chef weiß Aufgaben zu delegieren."),
      w("la conciliación laboral", "die Vereinbarkeit von Familie und Beruf", "La conciliación laboral sigue siendo difícil para muchos padres.", "Die Vereinbarkeit von Familie und Beruf ist für viele Eltern weiterhin schwierig."),
    ],
    C2: [
      w("el enchufe", "Vitamin B (Beziehungen)", "Consiguió el puesto por enchufe.", "Er hat die Stelle über Vitamin B bekommen."),
      w("ponerse las pilas", "sich ins Zeug legen", "Si queremos cumplir el plazo, hay que ponerse las pilas.", "Wenn wir die Frist einhalten wollen, müssen wir uns ins Zeug legen."),
      w("el despido improcedente", "die ungerechtfertigte Kündigung", "El tribunal declaró el despido improcedente.", "Das Gericht erklärte die Kündigung für ungerechtfertigt."),
    ],
  },

  Freizeit: {
    A1: [
      w("leer", "lesen", "Leo un libro.", "Ich lese ein Buch."),
      w("la música", "die Musik", "Me gusta la música.", "Ich mag Musik."),
      w("el fútbol", "der Fußball", "Juego al fútbol los sábados.", "Ich spiele samstags Fußball."),
    ],
    A2: [
      w("ir al cine", "ins Kino gehen", "¿Vamos al cine esta noche?", "Gehen wir heute Abend ins Kino?"),
      w("el fin de semana", "das Wochenende", "El fin de semana voy a la playa.", "Am Wochenende fahre ich an den Strand."),
      w("quedar", "sich verabreden", "He quedado con Ana a las seis.", "Ich bin mit Ana um sechs verabredet."),
    ],
    B1: [
      w("la afición", "das Hobby", "Mi afición es la fotografía.", "Mein Hobby ist die Fotografie."),
      w("hacer senderismo", "wandern", "En verano solemos hacer senderismo en los Pirineos.", "Im Sommer wandern wir meistens in den Pyrenäen."),
      w("apuntarse", "sich anmelden", "Me he apuntado a un curso de baile.", "Ich habe mich für einen Tanzkurs angemeldet."),
    ],
    B2: [
      w("desconectar", "abschalten", "Necesito un fin de semana para desconectar del trabajo.", "Ich brauche ein Wochenende, um von der Arbeit abzuschalten."),
      w("el ocio", "die Freizeitgestaltung", "La oferta de ocio en Madrid es enorme.", "Das Freizeitangebot in Madrid ist riesig."),
      w("ir de tapas", "Tapas essen gehen", "Los viernes vamos de tapas por el centro.", "Freitags gehen wir in der Innenstadt Tapas essen."),
    ],
    C1: [
      w("estar enganchado a", "süchtig sein nach (ugs.)", "Estoy enganchado a esta serie.", "Ich bin süchtig nach dieser Serie."),
      w("trasnochar", "lange aufbleiben", "Si trasnochas el sábado, el domingo no hay quien te levante.", "Wenn du samstags lange aufbleibst, kriegt dich sonntags keiner aus dem Bett."),
      w("la escapada", "der Kurztrip", "Nos hicimos una escapada a Toledo.", "Wir haben einen Kurztrip nach Toledo gemacht."),
    ],
    C2: [
      w("salir de marcha", "feiern gehen", "Salimos de marcha y volvimos de madrugada.", "Wir sind feiern gegangen und erst im Morgengrauen zurückgekommen."),
      w("tumbarse a la bartola", "faulenzen", "En vacaciones me tumbo a la bartola.", "Im Urlaub faulenze ich nach Herzenslust."),
      w("la tertulia", "die Gesprächsrunde", "Cada jueves participa en una tertulia literaria en el café del barrio.", "Jeden Donnerstag nimmt sie an einer literarischen Gesprächsrunde im Café des Viertels teil."),
    ],
  },

  "Auf dem Klo": {
    A1: [
      w("el baño", "die Toilette", "¿Dónde está el baño?", "Wo ist die Toilette?"),
      w("el papel higiénico", "das Toilettenpapier", "No hay papel higiénico.", "Es gibt kein Toilettenpapier."),
      w("ocupado", "besetzt", "El baño está ocupado.", "Die Toilette ist besetzt."),
    ],
    A2: [
      w("los servicios", "die Toiletten (öffentlich)", "Los servicios están al fondo a la derecha.", "Die Toiletten sind hinten rechts."),
      w("libre", "frei", "¿Está libre el baño?", "Ist die Toilette frei?"),
      w("lavarse las manos", "sich die Hände waschen", "Me lavo las manos con jabón.", "Ich wasche mir die Hände mit Seife."),
    ],
    B1: [
      w("tirar de la cadena", "spülen", "No te olvides de tirar de la cadena.", "Vergiss nicht zu spülen."),
      w("tener ganas de ir al baño", "auf die Toilette müssen", "Para el coche, tengo muchas ganas de ir al baño.", "Halt mal an, ich muss dringend auf die Toilette."),
      w("el lavabo", "das Waschbecken", "El lavabo está junto a la puerta.", "Das Waschbecken ist neben der Tür."),
    ],
    B2: [
      w("el váter", "das Klo (ugs.)", "Se me cayó el móvil al váter.", "Mir ist das Handy ins Klo gefallen."),
      w("estar atascado", "verstopft sein", "El váter está atascado, hay que llamar al fontanero.", "Das Klo ist verstopft, wir müssen den Klempner rufen."),
      w("el desatascador", "die Saugglocke", "¿Tienes un desatascador?", "Hast du eine Saugglocke?"),
    ],
    C1: [
      w("aguantarse", "es sich verkneifen", "Me aguanté durante todo el viaje en autobús.", "Ich habe es mir die ganze Busfahrt über verkniffen."),
      w("hacer sus necesidades", "sein Geschäft verrichten", "El perro hizo sus necesidades en la acera.", "Der Hund hat sein Geschäft auf dem Gehweg verrichtet."),
      w("el retrete", "der Abort", "En la casa del pueblo, el retrete estaba en el patio.", "Im Haus auf dem Dorf war der Abort im Hof."),
    ],
    C2: [
      w("el inodoro", "die Toilettenschüssel (fachspr.)", "Instalaron un inodoro con cisterna empotrada.", "Sie haben eine Toilette mit Unterputz-Spülkasten eingebaut."),
      w("hacer de vientre", "Stuhlgang haben (förmlich)", "El médico me preguntó si hacía de vientre con regularidad.", "Der Arzt fragte mich, ob ich regelmäßig Stuhlgang habe."),
      w("mear fuera del tiesto", "danebenliegen (derb, wörtl. neben den Topf pinkeln)", "Con ese comentario measte fuera del tiesto.", "Mit diesem Kommentar hast du voll danebengelegen."),
    ],
  },

  Einkaufen: {
    A1: [
      w("comprar", "kaufen", "Compro pan y leche.", "Ich kaufe Brot und Milch."),
      w("la tienda", "der Laden", "La tienda abre a las nueve.", "Der Laden öffnet um neun."),
      w("¿cuánto cuesta?", "was kostet?", "¿Cuánto cuesta esta camiseta?", "Was kostet dieses T-Shirt?"),
    ],
    A2: [
      w("el supermercado", "der Supermarkt", "Voy al supermercado a comprar fruta.", "Ich gehe in den Supermarkt, um Obst zu kaufen."),
      w("la talla", "die Größe (Kleidung)", "¿Tiene esta camisa en la talla M?", "Haben Sie dieses Hemd in Größe M?"),
      w("pagar con tarjeta", "mit Karte zahlen", "¿Puedo pagar con tarjeta?", "Kann ich mit Karte zahlen?"),
    ],
    B1: [
      w("probarse", "anprobieren", "¿Puedo probarme estos pantalones?", "Kann ich diese Hose anprobieren?"),
      w("el probador", "die Umkleidekabine", "Los probadores están al fondo.", "Die Umkleidekabinen sind hinten."),
      w("las rebajas", "der Schlussverkauf", "En enero empiezan las rebajas.", "Im Januar beginnt der Schlussverkauf."),
    ],
    B2: [
      w("devolver", "zurückgeben", "Si no le queda bien, puede devolverlo en un plazo de treinta días.", "Wenn es Ihnen nicht passt, können Sie es innerhalb von dreißig Tagen zurückgeben."),
      w("el tique", "der Kassenbon", "Guarde el tique por si quiere cambiarlo.", "Bewahren Sie den Kassenbon auf, falls Sie es umtauschen möchten."),
      w("la ganga", "das Schnäppchen", "Estas zapatillas fueron una ganga.", "Diese Turnschuhe waren ein Schnäppchen."),
    ],
    C1: [
      w("regatear", "feilschen", "En el rastro se puede regatear.", "Auf dem Flohmarkt kann man feilschen."),
      w("ir de escaparates", "einen Schaufensterbummel machen", "Los domingos nos gusta ir de escaparates.", "Sonntags machen wir gern einen Schaufensterbummel."),
      w("la compra compulsiva", "der Kaufrausch", "La publicidad fomenta la compra compulsiva.", "Werbung fördert den Kaufrausch."),
    ],
    C2: [
      w("costar un ojo de la cara", "ein Vermögen kosten", "Este abrigo me costó un ojo de la cara.", "Dieser Mantel hat mich ein Vermögen gekostet."),
      w("a precio de saldo", "zum Ramschpreis", "Vendieron las existencias a precio de saldo.", "Sie haben die Restbestände zu Ramschpreisen verkauft."),
      w("la obsolescencia programada", "die geplante Obsoleszenz", "Muchos aparatos dejan de funcionar por la obsolescencia programada.", "Viele Geräte gehen wegen geplanter Obsoleszenz kaputt."),
    ],
  },
};

export const THEMEN = Object.keys(woerter);
