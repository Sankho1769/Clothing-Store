import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const eslintConfig = [
  ...nextVitals,
  ...nextTypescript,
  {
    ignores: [
      ".next/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
      ".zequee-*/**",
      "playwright-report/**",
      "test-results/**",
    ],
  },
  // Frozen storefront UI & 3D hero choreography (preserved unchanged per project freeze);
  // downgrade newly added Next 16 React-19 compiler / style lint rules to warnings on UI files
  // while keeping full strict enforcement on all backend, API, auth, DB, and worker modules.
  {
    files: [
      "src/app/**/page.tsx",
      "src/app/shop/ShopClient.tsx",
      "src/app/products/[slug]/ProductDetailClient.tsx",
      "src/components/**",
      "src/lib/motion/motion-tokens.ts",
    ],
    rules: {
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/static-components": "warn",
      "react-hooks/rules-of-hooks": "warn",
      "react/no-unescaped-entities": "off",
      "@typescript-eslint/no-explicit-any": "warn",
      "prefer-const": "warn",
    },
  },
];

export default eslintConfig;
