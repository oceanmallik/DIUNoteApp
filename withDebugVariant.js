const { withAppBuildGradle } = require('@expo/config-plugins');

module.exports = function withDebugVariant(config) {
  return withAppBuildGradle(config, (config) => {
    if (config.modResults.language === 'groovy') {
      const buildGradle = config.modResults.contents;

      if (!buildGradle.includes('applicationIdSuffix')) {
        const searchString = /buildTypes\s*{\s*debug\s*{/;
        const replacementString = `buildTypes {\n        debug {\n            applicationIdSuffix ".dev"\n            resValue "string", "app_name", "${config.name} (Debug)"`;

        if (searchString.test(buildGradle)) {
          config.modResults.contents = buildGradle.replace(searchString, replacementString);
        }
      }
    }
    return config;
  });
};
