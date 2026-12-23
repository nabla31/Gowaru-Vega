// @vega-provider movix
// @vega-version 0.1.6
exports.getSettingsSchema = async function () {
  return [
  {
    "key": "language",
    "type": "select",
    "label": "Langue préférée",
    "description": "Filtre les sources par langue quand c'est possible",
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
        "label": "VOSTFR d'abord",
        "value": "vostfr"
      }
    ]
  },
  {
    "key": "skipSlowHosts",
    "type": "toggle",
    "label": "Ignorer les hosts lents",
    "description": "Exclut les hosts connus pour être lents ou dead (dood, streamtape…)",
    "defaultValue": false
  }
];
};
