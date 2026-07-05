// Replaces every `import.meta` expression with `({})`. Several Three.js / R3F
// dependencies are pre-built for Vite and reference `import.meta.env.MODE`,
// which causes "Cannot use 'import.meta' outside a module" at runtime under
// Metro. After this transform: `import.meta.env` -> `({}).env` -> undefined,
// which the surrounding ternaries already handle.
function transformImportMetaAll() {
  return {
    name: 'transform-import-meta-all',
    visitor: {
      MetaProperty(path) {
        const { node } = path;
        if (
          node.meta &&
          node.meta.name === 'import' &&
          node.property &&
          node.property.name === 'meta'
        ) {
          path.replaceWithSourceString('({})');
        }
      },
    },
  };
}

module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [transformImportMetaAll],
  };
};
