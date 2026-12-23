// @vega-provider webflix
// @vega-version 0.1.4
exports.getSettingsSchema = async function () {
  return [
  {
    "key": "language",
    "type": "select",
    "label": "Langue préférée",
    "description": "Ne résout que les sources de la langue choisie quand c'est possible",
    "defaultValue": "all",
    "options": [
      {
        "label": "Tout (VF + VOSTFR)",
        "value": "all"
      },
      {
        "label": "VF d'abord (filtre VOSTFR)",
        "value": "vf"
      },
      {
        "label": "VOSTFR d'abord (filtre VF)",
        "value": "vostfr"
      }
    ]
  },
  {
    "key": "excludeHosts",
    "type": "text",
    "label": "Hosts exclus",
    "description": "Noms séparés par des virgules, ex: uqload, multiup. Laisser vide pour tout garder.",
    "placeholder": "uqload, multiup"
  }
];
};
