// @vega-provider fluneo
// @vega-version 1.1.0
exports.getSettingsSchema = async function () {
  return [
  {
    "key": "reader",
    "type": "toggle",
    "label": "Repli lecteur web (r.jina.ai)",
    "description": "Activé : si le site répond « Cloudflare challenge » (ou sans cookie), la page est lue via r.jina.ai. Désactivez-le pour interdire tout appel à ce service tiers.",
    "defaultValue": true
  },
  {
    "key": "readerKey",
    "type": "text",
    "label": "Clé API du lecteur (optionnel)",
    "description": "Jeton r.jina.ai (Bearer) pour augmenter le quota de requêtes.",
    "placeholder": "jina_..."
  },
  {
    "key": "cfClearance",
    "type": "text",
    "label": "Cookie cf_clearance (optionnel)",
    "description": "Valeur du cookie cf_clearance (ou la ligne Cookie complète). Voie directe plus rapide, expire en quelques heures.",
    "placeholder": "cf_clearance=..."
  },
  {
    "key": "userAgent",
    "type": "text",
    "label": "User-Agent du navigateur (optionnel)",
    "description": "À renseigner avec le cookie : doit être EXACTEMENT le même UA que le navigateur qui a obtenu le cookie.",
    "placeholder": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) ..."
  },
  {
    "key": "language",
    "type": "select",
    "label": "Langue",
    "description": "Limite les sources à une version quand elle existe.",
    "defaultValue": "all",
    "options": [
      {
        "label": "Tout (VF + VOSTFR)",
        "value": "all"
      },
      {
        "label": "VF uniquement",
        "value": "vf"
      },
      {
        "label": "VOSTFR uniquement",
        "value": "vostfr"
      }
    ]
  }
];
};
