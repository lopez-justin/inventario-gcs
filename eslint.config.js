module.exports = [
  {
    files: ['src/**/*.js', 'test/**/*.js'],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'commonjs',
      globals: {
        console: 'readonly', process: 'readonly',
        test: 'readonly', expect: 'readonly', describe: 'readonly',
        beforeEach: 'readonly', afterEach: 'readonly', jest: 'readonly',
      },
    },
    rules: {
      'no-undef': 'error',
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      'eqeqeq': 'error',
      'no-unreachable': 'error',
    },
  },
];

module.exports.push({ files: ['src/**/*.js'],
  languageOptions: { globals: { __dirname: 'readonly' } } });
module.exports.push({ files: ['src/public/**/*.js'],
  languageOptions: { globals: { document: 'readonly', fetch: 'readonly' } } });
