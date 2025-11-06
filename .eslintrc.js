/**
 * ESLint Configuration (TypeScript + Prettier + JSDoc + Airbnb)
 * --------------------------------------------------------------
 * This config enforces code quality, consistency, and documentation standards
 * across the team. Each rule below includes comments explaining its purpose.
 */

module.exports = {
  /* -------------------------------------------------------------
   * Parser Configuration
   * ------------------------------------------------------------- */
  parser: '@typescript-eslint/parser', // Use TypeScript-specific parser
  parserOptions: {
    ecmaVersion: 2022, // Support modern ECMAScript syntax
    sourceType: 'module', // Enable ES module imports/exports
    project: './tsconfig.json', // Link ESLint with TypeScript config for type-aware linting
  },

  /* -------------------------------------------------------------
   * Plugins
   * ------------------------------------------------------------- */
  plugins: [
    '@typescript-eslint', // Adds TypeScript-specific rules
    'prettier', // Integrates Prettier for consistent formatting
    'jsdoc', // Enforces JSDoc-style documentation
  ],

  /* -------------------------------------------------------------
   * Base Configurations to Extend
   * ------------------------------------------------------------- */
  extends: [
    'airbnb-base', // Airbnb base JavaScript style guide
    'airbnb-typescript/base', // Airbnb rules for TypeScript
    '@typescript-eslint/recommended', // Recommended TypeScript rules
    '@typescript-eslint/recommended-requiring-type-checking', // Type-checking rules
    'prettier', // Disables ESLint rules that conflict with Prettier
  ],

  /* -------------------------------------------------------------
   * Environment Settings
   * ------------------------------------------------------------- */
  env: {
    node: true, // Enables Node.js global variables and scoping
    es2022: true, // Enables ES2022 globals
    jest: true, // Enables Jest testing globals
  },

  /* -------------------------------------------------------------
   * Files to Ignore
   * ------------------------------------------------------------- */
  ignorePatterns: [
    'dist/', // Ignore compiled output
    'node_modules/', // Ignore dependencies
    '*.js', // Ignore plain JS files (only lint TS)
    'coverage/', // Ignore test coverage outputs
  ],

  /* -------------------------------------------------------------
   * Rules
   * ------------------------------------------------------------- */
  rules: {
    /* ------------------------------
     * Prettier Integration
     * ------------------------------ */
    'prettier/prettier': 'error', // Enforce Prettier formatting

    /* ------------------------------
     * General JavaScript Rules
     * ------------------------------ */
    'no-console': 'error', // Disallow use of console.log
    'no-var': 'error', // Enforce let/const instead of var
    'prefer-const': 'error', // Suggest using const for values that never change
    'curly': 'error', // Require curly braces around all control statements
    'no-unused-expressions': 'error', // Disallow unused expressions (e.g., `foo && bar()`)
    'no-eval': 'error', // Disallow use of eval() for security reasons
    'no-implied-eval': 'error', // Disallow passing strings to setTimeout or setInterval
    'no-new-func': 'error', // Disallow Function constructor (security risk)
    'no-script-url': 'error', // Disallow `javascript:` URLs

    /* ------------------------------
     * TypeScript-Specific Rules
     * ------------------------------ */
    '@typescript-eslint/no-unused-vars': [
      'error',
      { argsIgnorePattern: '^_' }, // Allow unused args prefixed with _
    ],
    '@typescript-eslint/explicit-function-return-type': 'error', // Require explicit return types for functions
    '@typescript-eslint/no-explicit-any': 'error', // Disallow use of the `any` type
    '@typescript-eslint/no-floating-promises': 'error', // Require handling of Promises
    '@typescript-eslint/array-type': [
      'error',
      { default: 'array-simple' }, // Enforce simple array type declarations (e.g., string[])
    ],
    '@typescript-eslint/consistent-type-imports': 'error', // Enforce `import type` for type-only imports
    '@typescript-eslint/no-non-null-assertion': 'error', // Disallow non-null assertions (`!`)
    '@typescript-eslint/prefer-nullish-coalescing': 'error', // Prefer `??` over `||` for nullable checks
    '@typescript-eslint/prefer-optional-chain': 'error', // Prefer optional chaining (e.g., `obj?.prop`)
    '@typescript-eslint/no-unnecessary-type-assertion': 'error', // Disallow unnecessary type casts
    '@typescript-eslint/no-unsafe-assignment': 'error', // Disallow assigning values of `any` type
    '@typescript-eslint/no-unsafe-call': 'error', // Disallow calling values of `any` type
    '@typescript-eslint/no-unsafe-member-access': 'error', // Disallow member access on values of `any` type
    '@typescript-eslint/no-unsafe-return': 'error', // Disallow returning values of `any` type

    /* ------------------------------
     * Code Quality Rules
     * ------------------------------ */
    'max-lines': ['error', 500], // Limit total lines per file
    'max-depth': ['error', 5], // Limit nested blocks to 5 levels
    'max-lines-per-function': ['error', 200], // Limit lines per function
    'max-params': ['error', 5], // Limit function parameters
    'complexity': ['error', 10], // Limit cyclomatic complexity

    /* ------------------------------
     * JSDoc Rules
     * ------------------------------ */
    'jsdoc/require-jsdoc': [
      'error',
      {
        require: {
          FunctionDeclaration: true, // Require docs for functions
          ClassDeclaration: true, // Require docs for classes
          MethodDefinition: true, // Require docs for methods
        },
        contexts: [
          'FunctionDeclaration',
          'ClassDeclaration',
          'MethodDefinition',
          'ExportNamedDeclaration[declaration.type="FunctionDeclaration"]',
          'ExportNamedDeclaration[declaration.type="ClassDeclaration"]',
        ],
      },
    ],
    'jsdoc/require-description': 'error', // Require a description in JSDoc
    'jsdoc/require-param': 'error', // Require @param tags for all params
    'jsdoc/require-param-description': 'error', // Require descriptions for params
    'jsdoc/require-returns': 'error', // Require @returns for functions that return a value
    'jsdoc/require-returns-description': 'error', // Require a description for @returns
    'jsdoc/check-param-names': 'error', // Validate that parameter names in JSDoc match code
    'jsdoc/check-return-names': 'error', // Validate return tag names
    'jsdoc/check-types': 'error', // Validate JSDoc types

    /* ------------------------------
     * Import Rules
     * ------------------------------ */
    'import/order': [
      'error',
      {
        groups: [
          'builtin', // Node.js built-in modules
          'external', // npm packages
          'internal', // Internal aliases
          'parent', // Parent imports (../)
          'sibling', // Sibling imports (./)
          'index', // Index imports
        ],
        'newlines-between': 'always', // Require newline between import groups
      },
    ],
    'import/no-default-export': 'error', // Disallow default exports to promote named exports
    'import/prefer-default-export': 'off', // Disable forcing default exports
  },

  /* -------------------------------------------------------------
   * Overrides for Test Files
   * ------------------------------------------------------------- */
  overrides: [
    {
      files: ['**/*.test.ts', '**/*.spec.ts'],
      rules: {
        'jsdoc/require-jsdoc': 'off', // No need for JSDoc in tests
        'max-lines-per-function': 'off', // Allow long test functions
      },
    },
  ],
};
