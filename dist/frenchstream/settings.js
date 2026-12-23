// @vega-provider frenchstream
// @vega-version 2.0.24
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
    "description": "Noms séparés par des virgules, ex: dood, streamtape, fsvid. Laisser vide pour tout garder.",
    "placeholder": "dood, streamtape"
  }
];
};
