// Valky's fare, schedule and listing rules live once, in ../lib, and are shared with the web app.
const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const config = getDefaultConfig(__dirname);
config.watchFolders = [path.resolve(__dirname, "../lib")];

module.exports = config;
