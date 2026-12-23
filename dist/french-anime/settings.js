// @vega-provider french-anime
// @vega-version 0.3.1
exports.getSettingsSchema = async function () {
  return [
  {
    "key": "turnstileEnabled",
    "type": "toggle",
    "label": "Activer le solveur Turnstile",
    "description": "Les lecteurs DoodStream/Playmogo sont protégés par Cloudflare Turnstile. Nécessite une clé API.",
    "defaultValue": false
  },
  {
    "key": "turnstileService",
    "type": "select",
    "label": "Service de résolution",
    "description": "Utilisé uniquement si le solveur est activé.",
    "defaultValue": "capsolver",
    "options": [
      {
        "label": "CapSolver",
        "value": "capsolver"
      },
      {
        "label": "2Captcha",
        "value": "2captcha"
      }
    ]
  },
  {
    "key": "turnstileApiKey",
    "type": "text",
    "label": "Clé API du solveur",
    "description": "Clé de votre compte CapSolver/2Captcha. Stockée par l'app, jamais embarquée dans le provider.",
    "placeholder": "CAP-xxxxxxxx"
  }
];
};
