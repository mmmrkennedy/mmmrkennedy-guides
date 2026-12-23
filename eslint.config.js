import js from "@eslint/js";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";
import globals from "globals";

export default [
    {
        // Generated output and local-only folders. Ignored folders are never
        // walked, which matters for the multi-GB image archives.
        ignores: [
            "dist/**",
            ".solver-ssr/**",
            ".wrangler/**",
            "dumped_game_scripts/**",
            ".variants/**",
            "_img_backup/**",
            "recovered/**",
            "q95_compare/**",
            "PSD ZM_Guides/**",
            ".venv/**",
        ],
    },
    js.configs.recommended,
    {
        files: ["**/*.cjs"],
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: "commonjs",
            globals: {
                ...globals.node,
            },
        },
        rules: {
            "no-unused-vars": [
                "warn",
                {
                    argsIgnorePattern: "^_",
                    varsIgnorePattern: "^_",
                },
            ],
            "no-console": "off",
            "prefer-const": "warn",
            "no-var": "error",
            eqeqeq: "warn",
            "no-debugger": "error",
        },
    },
    // Every .js file is Node (build scripts, configs, src/_data) or a Cloudflare
    // Pages Function. Browser code is all TypeScript.
    {
        files: ["**/*.js"],
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: "module",
        },
        rules: {
            "no-unused-vars": [
                "warn",
                {
                    argsIgnorePattern: "^_",
                    varsIgnorePattern: "^_",
                },
            ],
            "no-console": ["warn", { allow: ["warn", "error"] }],
            "prefer-const": "warn",
            "no-var": "error",
            eqeqeq: "warn",
            "no-debugger": "error",
        },
    },
    ...tseslint.configs.recommended.map((config) => ({
        ...config,
        files: ["**/*.{ts,tsx}"],
    })),
    {
        files: ["**/*.{ts,tsx}"],
        plugins: {
            react,
            "react-hooks": reactHooks,
        },
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: "module",
            parserOptions: {
                ecmaFeatures: {
                    jsx: true,
                },
            },
            globals: {
                ...globals.browser,
            },
        },
        settings: {
            react: {
                version: "detect",
            },
        },
        rules: {
            "react/jsx-uses-react": "error",
            "react/jsx-uses-vars": "error",
            "react/prop-types": "off",

            "react-hooks/rules-of-hooks": "error",
            "react-hooks/exhaustive-deps": "warn",

            "@typescript-eslint/no-unused-vars": [
                "warn",
                {
                    argsIgnorePattern: "^_",
                    varsIgnorePattern: "^_",
                },
            ],
            "@typescript-eslint/no-explicit-any": "warn",
            "no-console": ["warn", { allow: ["warn", "error"] }],
            "prefer-const": "warn",
            "no-var": "error",
            eqeqeq: "warn",
            "no-debugger": "error",
        },
    },
    {
        files: ["build_scripts/**"],
        languageOptions: {
            globals: {
                ...globals.node,
            },
        },
        rules: {
            "no-console": "off",
        },
    },
    {
        files: ["**/*.js"],
        ignores: ["functions/**"],
        languageOptions: {
            globals: {
                ...globals.node,
            },
        },
    },
    {
        files: ["functions/**/*.js"],
        languageOptions: {
            globals: {
                ...globals.serviceworker,
            },
        },
    },
];
