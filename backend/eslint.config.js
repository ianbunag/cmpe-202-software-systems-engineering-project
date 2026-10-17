import js from "@eslint/js";
import globals from "globals";
import {defineConfig} from "eslint/config";
import {importX} from 'eslint-plugin-import-x'

export default defineConfig([
    {
        files: ["**/*.{js,mjs,cjs}"],
        plugins: {js},
        extends: [
            js.configs.recommended,
            importX.flatConfigs.recommended,
        ],
        languageOptions: {
            globals: {
                ...globals.browser,
                ...globals.node
            }
        }
    },
]);
