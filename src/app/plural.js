// Plural der Nomen für die Seite „Wortlisten“.
// Das erste Wort nach dem Artikel und die folgenden Adjektive bekommen den Plural,
// ab einer Präposition („de“, „del“ …) bleibt alles gleich: los platos del día.

const PRAEPOSITIONEN = ["de", "del", "a", "al", "con", "para", "por", "en"];
const AKZENT_WEG = { á: "a", é: "e", í: "i", ó: "o", ú: "u" };

// Ausnahmen: ganzer Plural und Erklärung
const AUSNAHMEN = {
  "el examen": ["los exámenes", "+ es, dafür kommt ein Akzent dazu (exa-men → e-xá-me-nes)"],
  "el currículum": ["los currículums", "Fremdwort: + s"],
  "el primer plato": ["los primeros platos", "„primer“ wird zu „primeros“"],
  "el menú degustación": ["los menús degustación", "Nur „menú“ bekommt den Plural"],
  "el gasto hormiga": ["los gastos hormiga", "Nur „gasto“ bekommt den Plural"],
  "la relación calidad-precio": ["las relaciones calidad-precio", "Nur „relación“ bekommt den Plural, der Akzent fällt weg"],
  "el camping": ["los campings", "Fremdwort: + s"],
  "el carnet de conducir": ["los carnés de conducir", "Fremdwort: meist „carnés“ (auch „carnets“)"],
};

// Steht schon im Plural: Singular dazu, falls es einen üblichen gibt
const SINGULAR = {
  "los zapatos": "el zapato",
  "los videojuegos": "el videojuego",
  "las entradas": "la entrada",
  "los apuntes": "el apunte",
  "los aseos": "el aseo",
  "los servicios": "el servicio",
  "las rebajas": "la rebaja",
  "las prácticas": "la práctica",
};

// Gibt es zwar im Plural, wird aber fast nur im Singular benutzt
const MEIST_SINGULAR = new Set([
  "la gente", "el dinero", "la leche", "el ocio", "el paro", "el fútbol", "la música", "el ajedrez",
  "el efectivo", "el consumismo", "la productividad", "la precariedad laboral", "el pluriempleo",
  "la selectividad", "la pedagogía", "la docencia", "el saneamiento", "el acoso escolar",
  "el abandono escolar", "el fracaso escolar", "la obsolescencia programada", "la escolarización obligatoria",
  "el voluntariado", "el clima laboral", "la cultura empresarial", "la vida nocturna",
  "la experiencia laboral", "la conciliación laboral", "el poder adquisitivo", "el rendimiento",
  "el rendimiento escolar", "la sobremesa", "el emplatado", "el maridaje",
  "la salud", "la nieve", "la paz", "la suerte",
  "la sangre", "la sed", "el hambre", "el frío", "el calor", "la mantequilla", "la miel", "la harina",
  "la pimienta", "el equipaje", "la basura", "la confianza", "la tristeza", "la vergüenza", "la niebla",
  "el norte", "el sur", "el este", "el oeste", "el tenis", "el baloncesto", "la natación", "el tráfico",
  "la gasolina", "la contaminación", "el medio ambiente", "la paciencia", "la calma", "el pasado",
  "el futuro", "la juventud", "la infancia", "la nata",
]);
const KEIN_PLURAL = { "el dolce far niente": "Italienische Redewendung, hat keinen Plural." };

const silben = (wort) => (wort.match(/[aeiouáéíóúü]+/g) ?? []).length;

// Plural eines einzelnen Wortes und die Regel dazu
function pluralWort(wort) {
  if (/[aeiouáéó]$/.test(wort)) return [wort + "s", "Endet auf Vokal: + s"];
  if (/ú$/.test(wort)) return [wort + "s", "Endet auf -ú: + s"];
  if (wort.endsWith("z")) return [wort.slice(0, -1) + "ces", "Endet auf -z: z wird zu c, dann + es"];
  if (wort.endsWith("s") || wort.endsWith("x")) {
    const betontAmEnde = /[áéíóú][^aeiouáéíóú]*$/.test(wort);
    if (!betontAmEnde && silben(wort) > 1) return [wort, "Endet auf unbetontes -s: bleibt gleich"];
  }
  // Akzent auf der letzten Silbe fällt weg (avión → aviones), außer bei país → países
  const akzent = wort.match(/([aeiou]?)([áéíóú])([^aeiouáéíóú]+)$/);
  if (akzent && !(akzent[1] && "íú".includes(akzent[2]))) {
    const ohne = wort.slice(0, akzent.index + akzent[1].length) + AKZENT_WEG[akzent[2]] + akzent[3];
    return [ohne + "es", "Endet auf Konsonant: + es, der Akzent fällt weg"];
  }
  return [wort + "es", "Endet auf Konsonant: + es"];
}

export function plural(nomen, grammatik = "") {
  const zeilen = [["Singular", nomen]];
  const [artikel, ...woerter] = nomen.split(" ");

  if (artikel === "los" || artikel === "las") {
    const singular = SINGULAR[nomen];
    if (singular) return { notiz: "Steht in der Liste schon im Plural.", zeilen: [["Singular", singular], ["Plural", nomen]] };
    return { notiz: "Wird fast nur im Plural benutzt.", zeilen: [["Plural", nomen]] };
  }
  if (KEIN_PLURAL[nomen]) return { notiz: KEIN_PLURAL[nomen], zeilen };

  let pluralForm, regel;
  if (AUSNAHMEN[nomen]) {
    [pluralForm, regel] = AUSNAHMEN[nomen];
  } else {
    // „el agua“ ist weiblich: las aguas
    const neuerArtikel = artikel === "la" || grammatik.startsWith("weiblich") ? "las" : "los";
    let vorPraeposition = true;
    const neu = woerter.map((wort, i) => {
      if (PRAEPOSITIONEN.includes(wort) || wort.includes("-")) vorPraeposition = false;
      if (!vorPraeposition) return wort;
      const [p, r] = pluralWort(wort);
      if (i === 0) regel = r;
      return p;
    });
    pluralForm = [neuerArtikel, ...neu].join(" ");
    if (woerter.length > 1 && neu.slice(1).some((wort, i) => wort !== woerter[i + 1])) {
      regel += ". Das Adjektiv bekommt auch den Plural";
    }
  }
  zeilen.push(["Plural", pluralForm], ["Regel", regel]);

  const notizen = [];
  if (artikel === "el" && grammatik.startsWith("weiblich")) notizen.push("Weiblich: im Plural „las“.");
  if (MEIST_SINGULAR.has(nomen)) notizen.push("Wird meist nur im Singular benutzt.");
  return { notiz: notizen.join(" "), zeilen };
}
