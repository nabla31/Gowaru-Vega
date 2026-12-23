// @vega-provider 1jour1film
// @vega-version 0.1.0
exports.getSettingsSchema = async function () {
  return [
  {
    "key": "language",
    "type": "select",
    "label": "Langue préférée",
    "description": "Les flux VF sont prioritaires ; les sous-titres restent disponibles.",
    "defaultValue": "all",
    "options": [
      {
        "label": "Tout",
        "value": "all"
      },
      {
        "label": "VF uniquement",
        "value": "vf"
      }
    ]
  }
];
};
