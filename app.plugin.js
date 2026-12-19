// The Expo config plugin: "plugins": [["@pintiv/react-native", { "returnUrlScheme": "com.example.app" }]].
const plugin = require('./plugin/build');
module.exports = plugin.default ?? plugin;
