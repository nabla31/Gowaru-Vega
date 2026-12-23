// @vega-provider jetanimes
// @vega-version 0.3.0
exports.getSettingsSchema = async function () {
  return [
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
