const fs = require('fs');
const path = require('path');
const pkg = require('../package.json');
const { FRUITS } = require('../src/data/fruits');

const distDir = path.join(__dirname, '..', 'dist');
fs.mkdirSync(distDir, { recursive: true });

const buildInfo = {
  app: pkg.name,
  version: pkg.version,
  fruitCatalogCount: FRUITS.length,
  builtAt: new Date().toISOString()
};

fs.writeFileSync(
  path.join(distDir, 'build-info.json'),
  JSON.stringify(buildInfo, null, 2),
  'utf8'
);

console.log(`Build succeeded: ${pkg.name} v${pkg.version} (${FRUITS.length} fruits) -> dist/build-info.json`);
