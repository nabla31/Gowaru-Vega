// @vega-provider dessinanime
// @vega-version 0.1.0
exports.getSettingsSchema = async function () {
  return [
  {
    "key": "cfClearance",
    "type": "text",
    "label": "Cookie cf_clearance (secours)",
    "description": "Facultatif. Valeur du cookie cf_clearance (ou la ligne Cookie complète) si les pages de contenu sont bloquées. Expire en quelques heures : rechargez le site dans le navigateur pour le renouveler.",
    "placeholder": "cf_clearance=..."
  },
  {
    "key": "userAgent",
    "type": "text",
    "label": "User-Agent du navigateur (secours)",
    "description": "Facultatif. Doit être EXACTEMENT le même UA que le navigateur qui a obtenu le cookie (sinon le cookie est invalidé).",
    "placeholder": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) ..."
  },
  {
    "key": "language",
    "type": "select",
    "label": "Langue",
    "description": "Limite les sources à une version quand elle existe sur la fiche.",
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
