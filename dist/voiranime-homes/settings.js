// @vega-provider voiranime-homes
// @vega-version 0.3.2
exports.getSettingsSchema = async function () {
  return [
  {
    "key": "allowBlockedCdns",
    "type": "toggle",
    "label": "Inclure les lecteurs luluvid (CDN tnmr)",
    "description": "Ces lecteurs aboutissent sur *.tnmr.org, qui répond 403 dans nos tests (blocage réseau/géo possible). À activer si les flux s'y lancent chez vous.",
    "defaultValue": false
  }
];
};
