// @vega-provider flixvision
// @vega-version 0.1.0
exports.getSettingsSchema = async function () {
  return [
  {
    "key": "language",
    "type": "select",
    "label": "Langue préférée",
    "description": "Filtre les serveurs interrogés (aucun impact sur la qualité).",
    "defaultValue": "all",
    "options": [
      {
        "label": "Tout (VF + VO)",
        "value": "all"
      },
      {
        "label": "VF uniquement",
        "value": "vf"
      },
      {
        "label": "VO uniquement",
        "value": "vo"
      }
    ]
  }
];
};
