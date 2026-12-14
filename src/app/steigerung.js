// Steigerung der Adjektive für die Seite „Wortlisten“:
// Vergleich (más … que), Superlativ (el/la más …) und „sehr“ (-ísimo).

const AKZENT_WEG = { á: "a", é: "e", í: "i", ó: "o", ú: "u" };
const ohneAkzent = (wort) => wort.replace(/[áéíóú]/g, (b) => AKZENT_WEG[b]);

// Unregelmäßige Formen; fehlende Teile werden regelmäßig gebildet
const UNREGELMAESSIG = {
  bueno: { mehr: "mejor que", superlativ: "el/la mejor" },
  malo: { mehr: "peor que", superlativ: "el/la peor" },
  grande: {
    mehr: "más grande que / mayor que",
    superlativ: "el/la más grande / el/la mayor",
    notiz: "„mayor“ eher im übertragenen Sinn: el mayor problema.",
  },
  pequeño: {
    mehr: "más pequeño, -a que / menor que",
    notiz: "„menor“ vor allem beim Alter: mi hermana menor (meine jüngere Schwester).",
  },
  joven: {
    mehr: "más joven que / menor que",
    sehr: "jovencísimo, -a",
    notiz: "„menor“ vor allem beim Alter: mi hermano menor.",
  },
  viejo: {
    mehr: "más viejo, -a que / mayor que",
    notiz: "Bei Personen ist „mayor“ höflicher: mi padre es mayor que mi madre.",
  },
  antiguo: { sehr: "antiquísimo, -a" },
  caliente: { sehr: "calentísimo, -a" },
  fuerte: { sehr: "fortísimo, -a (ugs. fuertísimo)" },
  trabajador: { sehr: "muy trabajador, -a (-ísimo ist unüblich)" },
  valiente: { sehr: "valentísimo, -a (ugs. valientísimo)" },
  independiente: { sehr: "muy independiente (-ísimo ist unüblich)" },
  fiel: { sehr: "fidelísimo, -a" },
  cruel: { sehr: "crudelísimo, -a (ugs. cruelísimo)" },
  encantador: { sehr: "muy encantador, -a (-ísimo ist unüblich)" },
};

// Schon gesteigert oder nicht steigerbar
const NICHT_STEIGERBAR = {
  mejor: "Ist schon der Komparativ von „bueno“: mejor que, el/la mejor.",
  peor: "Ist schon der Komparativ von „malo“: peor que, el/la peor.",
  mayor: "Ist schon der Komparativ von „grande“ bzw. „viejo“: mayor que, el/la mayor.",
  primero: "Eine Reihenfolge lässt sich nicht steigern.",
  último: "Eine Reihenfolge lässt sich nicht steigern.",
  próximo: "Eine Reihenfolge lässt sich nicht steigern.",
  mismo: "„Gleich“ lässt sich nicht steigern.",
  vegetariano: "Entweder vegetarisch oder nicht: wird nicht gesteigert.",
  posible: "Wird kaum gesteigert. Üblich ist: lo antes posible (so bald wie möglich).",
  imposible: "Wird nicht gesteigert. Wie „posible“: entweder möglich oder nicht.",
  perfecto: "Perfekt ist perfekt: wird nicht gesteigert.",
  gratuito: "Kostenlos oder nicht: wird nicht gesteigert.",
};

// „sehr …“: rápido → rapidísimo, rico → riquísimo, amable → amabilísimo
function isimo(wort) {
  if (/ío$/.test(wort)) return ohneAkzent(wort.slice(0, -1)) + "ísimo"; // frío → friísimo
  const w = ohneAkzent(wort);
  if (w.endsWith("ble")) return w.slice(0, -3) + "bilísimo";
  if (w.endsWith("io")) return w.slice(0, -2) + "ísimo"; // limpio → limpísimo
  if (w.endsWith("co")) return w.slice(0, -2) + "quísimo";
  if (w.endsWith("go")) return w.slice(0, -2) + "guísimo";
  if (w.endsWith("z")) return w.slice(0, -1) + "císimo";
  if (/[aeo]$/.test(w)) return w.slice(0, -1) + "ísimo";
  return w + "ísimo"; // fácil → facilísimo
}

export function steigere(adjektiv) {
  // „rápido, -a“ → männlich „rápido“, weiblich „rápida“
  const zweiFormen = adjektiv.endsWith(", -a");
  const m = adjektiv.replace(/, -a$/, "");
  const f = zweiFormen ? (m.endsWith("o") ? m.slice(0, -1) + "a" : m + "a") : m;
  const anzeige = zweiFormen ? `${m}, -a` : m;

  if (NICHT_STEIGERBAR[m]) return { notiz: NICHT_STEIGERBAR[m], zeilen: [["Grundform", anzeige]] };

  const sonder = UNREGELMAESSIG[m] ?? {};
  const superlativ = zweiFormen ? `el más ${m} / la más ${f}` : `el/la más ${m}`;
  return {
    notiz: sonder.notiz ?? "",
    zeilen: [
      ["Grundform", anzeige],
      ["mehr", sonder.mehr ?? `más ${anzeige} que`],
      ["weniger", `menos ${anzeige} que`],
      ["genauso", `tan ${anzeige} como`],
      ["am meisten", sonder.superlativ ?? superlativ],
      ["sehr", sonder.sehr ?? `${isimo(m)}, -a`],
    ],
  };
}
