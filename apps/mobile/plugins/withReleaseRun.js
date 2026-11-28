// Makes Xcode's Run button (Cmd + R) build the Release configuration, so
// the JavaScript is bundled into the app and it runs on a phone without the
// Mac's dev server. Applied on every `expo prebuild`, because ios/ is
// generated and not committed. To work against Metro again, switch the
// scheme's Run > Build Configuration back to Debug in Xcode.
const fs = require('node:fs');
const path = require('node:path');
const { withDangerousMod } = require('expo/config-plugins');

module.exports = function withReleaseRun(config) {
  return withDangerousMod(config, [
    'ios',
    (modConfig) => {
      const { platformProjectRoot, projectName } = modConfig.modRequest;
      const scheme = path.join(
        platformProjectRoot,
        `${projectName}.xcodeproj`,
        'xcshareddata',
        'xcschemes',
        `${projectName}.xcscheme`,
      );
      const xml = fs.readFileSync(scheme, 'utf8');
      const updated = xml.replace(
        /(<LaunchAction[^>]*?buildConfiguration = ")Debug(")/s,
        '$1Release$2',
      );
      if (
        updated === xml &&
        !/<LaunchAction[^>]*?buildConfiguration = "Release"/s.test(xml)
      ) {
        throw new Error(
          'withReleaseRun: could not find the LaunchAction build configuration',
        );
      }
      fs.writeFileSync(scheme, updated);
      return modConfig;
    },
  ]);
};
