// @vega-provider animesultra
// @vega-version 2.0.0
exports.getSettingsSchema = async function () {
  return [
  {
    "key": "language",
    "type": "select",
    "label": "Langue",
    "description": "Ordre de priorité des sources quand le site sert les deux versions.",
    "defaultValue": "all",
    "options": [
      {
        "label": "VF puis VOSTFR",
        "value": "all"
      },
      {
        "label": "VF uniquement en premier",
        "value": "vf"
      },
      {
        "label": "VOSTFR uniquement en premier",
        "value": "vostfr"
      }
    ]
  }
];
};
