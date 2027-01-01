// Règles de lint qui lisent les TYPES (`oxlint-tsgolint`) : aucun objet ne se rend en texte à l'insu de l'auteur. #5174
const DEFINIS = { allowBoolean: true, allowNullish: true, allowAny: true };

export default {
  plugins: ['typescript'],
  categories: { correctness: 'off' },
  options: { typeAware: true, reportUnusedDisableDirectives: 'off' },
  ignorePatterns: ['hotes/godot/cibles/**'],
  rules: {
    'typescript/no-base-to-string': 'error',
    'typescript/restrict-template-expressions': ['error', { ...DEFINIS, allowNumber: true, allowNever: true, allowRegExp: true, allowArray: true }],
    'typescript/restrict-plus-operands': ['error', { ...DEFINIS, allowNumberAndString: true }],
  },
};
