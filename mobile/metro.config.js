const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "..");
const sharedPkg = path.resolve(workspaceRoot, "packages/shared");

const config = getDefaultConfig(projectRoot);

// Allow Metro to watch and bundle the shared TypeScript core cleanly without hoisting collisions
config.watchFolders = [sharedPkg];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
];
config.resolver.extraNodeModules = {
  "@yekhoone/shared": path.resolve(sharedPkg, "src"),
};

module.exports = config;
