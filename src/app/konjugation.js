// Konjugation für die Seite „Wortlisten“: vier Zeitformen, sechs Personen.
// Regelmäßige Formen werden gebildet; Stammwechsel kommt aus der Grammatik-Angabe
// der Liste (z. B. „e → ie“), echte Ausnahmen stehen in UNREGELMAESSIG.

export const PERSONEN = ["yo", "tú", "él/ella", "nosotros", "vosotros", "ellos/ellas"];
const REFLEXIV = ["me", "te", "se", "nos", "os", "se"];

const ZEITEN = [
  { schluessel: "presente", name: "Presente", hinweis: "Gegenwart" },
  { schluessel: "indefinido", name: "Indefinido", hinweis: "abgeschlossen: ayer, una vez" },
  { schluessel: "imperfecto", name: "Imperfecto", hinweis: "früher, immer wieder" },
  { schluessel: "futuro", name: "Futuro", hinweis: "Zukunft" },
];

const ENDUNGEN = {
  ar: {
    presente: ["o", "as", "a", "amos", "áis", "an"],
    indefinido: ["é", "aste", "ó", "amos", "asteis", "aron"],
    imperfecto: ["aba", "abas", "aba", "ábamos", "abais", "aban"],
  },
  er: {
    presente: ["o", "es", "e", "emos", "éis", "en"],
    indefinido: ["í", "iste", "ió", "imos", "isteis", "ieron"],
    imperfecto: ["ía", "ías", "ía", "íamos", "íais", "ían"],
  },
  ir: {
    presente: ["o", "es", "e", "imos", "ís", "en"],
    indefinido: ["í", "iste", "ió", "imos", "isteis", "ieron"],
    imperfecto: ["ía", "ías", "ía", "íamos", "íais", "ían"],
  },
};
const FUTURO_ENDUNGEN = ["é", "ás", "á", "emos", "éis", "án"];

// Stammwechsel im Presente (nicht bei nosotros/vosotros)
const WECHSEL = { "e → ie": ["e", "ie"], "o → ue": ["o", "ue"], "u → ue": ["u", "ue"], "e → i": ["e", "i"] };

const FUTURO_STAMM = {
  tener: "tendr", venir: "vendr", poner: "pondr", salir: "saldr", poder: "podr",
  saber: "sabr", querer: "querr", hacer: "har", decir: "dir",
};

// Unregelmäßige Zeitformen; was fehlt, wird regelmäßig gebildet
const UNREGELMAESSIG = {
  ser: {
    presente: "soy eres es somos sois son",
    indefinido: "fui fuiste fue fuimos fuisteis fueron",
    imperfecto: "era eras era éramos erais eran",
  },
  ir: {
    presente: "voy vas va vamos vais van",
    indefinido: "fui fuiste fue fuimos fuisteis fueron",
    imperfecto: "iba ibas iba íbamos ibais iban",
  },
  estar: {
    presente: "estoy estás está estamos estáis están",
    indefinido: "estuve estuviste estuvo estuvimos estuvisteis estuvieron",
  },
  tener: {
    presente: "tengo tienes tiene tenemos tenéis tienen",
    indefinido: "tuve tuviste tuvo tuvimos tuvisteis tuvieron",
  },
  venir: {
    presente: "vengo vienes viene venimos venís vienen",
    indefinido: "vine viniste vino vinimos vinisteis vinieron",
  },
  hacer: {
    presente: "hago haces hace hacemos hacéis hacen",
    indefinido: "hice hiciste hizo hicimos hicisteis hicieron",
  },
  decir: {
    presente: "digo dices dice decimos decís dicen",
    indefinido: "dije dijiste dijo dijimos dijisteis dijeron",
  },
  poder: { indefinido: "pude pudiste pudo pudimos pudisteis pudieron" },
  querer: { indefinido: "quise quisiste quiso quisimos quisisteis quisieron" },
  saber: {
    presente: "sé sabes sabe sabemos sabéis saben",
    indefinido: "supe supiste supo supimos supisteis supieron",
  },
  poner: {
    presente: "pongo pones pone ponemos ponéis ponen",
    indefinido: "puse pusiste puso pusimos pusisteis pusieron",
  },
  ver: {
    presente: "veo ves ve vemos veis ven",
    indefinido: "vi viste vio vimos visteis vieron",
    imperfecto: "veía veías veía veíamos veíais veían",
  },
  dar: {
    presente: "doy das da damos dais dan",
    indefinido: "di diste dio dimos disteis dieron",
  },
  oír: {
    presente: "oigo oyes oye oímos oís oyen",
    indefinido: "oí oíste oyó oímos oísteis oyeron",
    futuro: "oiré oirás oirá oiremos oiréis oirán",
  },
  traer: { indefinido: "traje trajiste trajo trajimos trajisteis trajeron" },
  conducir: { indefinido: "conduje condujiste condujo condujimos condujisteis condujeron" },
  andar: { indefinido: "anduve anduviste anduvo anduvimos anduvisteis anduvieron" },
};

const NOTIZEN = {
  gustar: "Meist mit Pronomen: me gusta (mir gefällt), me gustan (mir gefallen).",
};

// Den letzten Vokal „von“ im Stamm ersetzen: pens → piens, dorm → duerm
function wechsle(stamm, [von, nach]) {
  const i = stamm.lastIndexOf(von);
  return i < 0 ? stamm : stamm.slice(0, i) + nach + stamm.slice(i + 1);
}

export function konjugiere(infinitiv, grammatik = "") {
  const reflexiv = /(ar|er|ir)se$/.test(infinitiv);
  const basis = reflexiv ? infinitiv.slice(0, -2) : infinitiv;
  const typ = basis.slice(-2).replace("í", "i"); // oír → ir
  const stamm = basis.slice(0, -2);
  const endungen = ENDUNGEN[typ];
  const wechsel = WECHSEL[grammatik];

  // Presente: Stammwechsel bei yo, tú, él, ellos
  const presente = endungen.presente.map(
    (endung, i) => (wechsel && [0, 1, 2, 5].includes(i) ? wechsle(stamm, wechsel) : stamm) + endung
  );
  const yoForm = grammatik.match(/^yo (\S+)$/); // z. B. „yo conozco“
  if (yoForm) presente[0] = yoForm[1];
  presente[0] = presente[0].replace(/guo$/, "go"); // seguir → sigo

  // Indefinido
  let indefinido;
  if (typ !== "ar" && /[aeo]$/.test(stamm)) {
    // Stamm endet auf Vokal: leer → leyó, leyeron
    indefinido = ["í", "íste", "yó", "ímos", "ísteis", "yeron"].map((endung) => stamm + endung);
  } else {
    indefinido = endungen.indefinido.map((endung, i) => {
      // -ir-Verben mit Stammwechsel: e → i, o → u bei él und ellos (pidió, durmió)
      if (typ === "ir" && wechsel && (i === 2 || i === 5)) {
        return wechsle(stamm, wechsel[0] === "o" ? ["o", "u"] : ["e", "i"]) + endung;
      }
      return stamm + endung;
    });
  }
  if (typ === "ar") {
    // Schreibung bei yo: busqué, llegué, empecé
    indefinido[0] = stamm.replace(/c$/, "qu").replace(/g$/, "gu").replace(/z$/, "c") + "é";
  }

  const formen = {
    presente,
    indefinido,
    imperfecto: endungen.imperfecto.map((endung) => stamm + endung),
    futuro: FUTURO_ENDUNGEN.map((endung) => (FUTURO_STAMM[basis] ?? basis) + endung),
  };
  for (const [zeit, text] of Object.entries(UNREGELMAESSIG[basis] ?? {})) {
    formen[zeit] = text.split(" ");
  }
  if (reflexiv) {
    for (const zeit in formen) formen[zeit] = formen[zeit].map((form, i) => `${REFLEXIV[i]} ${form}`);
  }

  return {
    notiz: NOTIZEN[basis] ?? "",
    zeiten: ZEITEN.map(({ schluessel, name, hinweis }) => ({ name, hinweis, formen: formen[schluessel] })),
  };
}
