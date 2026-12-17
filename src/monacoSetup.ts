// Monaco is bundled with the portal (no CDN fetch) and deliberately trimmed to
// the two languages the portal edits: JavaScript (transformer sources, which the
// engine evaluates as plain JS) and YAML (plugin manifests). `edcore.main` pulls
// the editor contributions (find, folding, bracket matching, multi-cursor, …)
// without the ~80 language grammars that the full `editor.main` entry would
// drag in.
import * as monaco from 'monaco-editor/esm/vs/editor/editor.api';
import 'monaco-editor/esm/vs/editor/edcore.main';
import 'monaco-editor/esm/vs/basic-languages/javascript/javascript.contribution';
import 'monaco-editor/esm/vs/basic-languages/yaml/yaml.contribution';
import 'monaco-editor/esm/vs/language/typescript/monaco.contribution';
import { loader } from '@monaco-editor/react';

import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';
import TsWorker from 'monaco-editor/esm/vs/language/typescript/ts.worker?worker';

export const EDITOR_THEME = 'reev-dark';
export const EDITOR_LANGUAGE = 'javascript';

/** Languages the portal's editors support. */
export type EditorLanguage = 'javascript' | 'yaml';

let configured = false;

export function setupMonaco(): typeof monaco {
    if (configured) return monaco;
    configured = true;

    (self as any).MonacoEnvironment = {
        getWorker(_workerId: string, label: string) {
            // 'javascript' is served by the TypeScript worker (it powers both).
            if (label === 'javascript' || label === 'typescript') return new TsWorker();
            return new EditorWorker();
        },
    };

    // Plain ES2020 JavaScript — no JSX, no modules, no type checking against a
    // tsconfig the engine does not have.
    monaco.languages.typescript.javascriptDefaults.setCompilerOptions({
        target: monaco.languages.typescript.ScriptTarget.ES2020,
        lib: ['es2020'],
        allowJs: true,
        checkJs: false,
        allowNonTsExtensions: true,
        noEmit: true,
    });
    monaco.languages.typescript.javascriptDefaults.setDiagnosticsOptions({
        noSemanticValidation: false,
        noSyntaxValidation: false,
    });

    // Slate-tinted theme so the editor keeps the portal's palette.
    monaco.editor.defineTheme(EDITOR_THEME, {
        base: 'vs-dark',
        inherit: true,
        rules: [
            { token: '', foreground: 'E2E8F0' },
            { token: 'comment', foreground: '64748B', fontStyle: 'italic' },
            { token: 'keyword', foreground: '38BDF8' },
            { token: 'string', foreground: '6EE7B7' },
            { token: 'number', foreground: 'FBBF24' },
            { token: 'regexp', foreground: 'F9A8D4' },
            // In the YAML grammar keys are emitted as `type` and anchors/aliases as `tag`.
            { token: 'type', foreground: 'A5B4FC' },
            { token: 'tag', foreground: 'F9A8D4' },
            { token: 'operators', foreground: '94A3B8' },
            { token: 'delimiter', foreground: '94A3B8' },
            { token: 'identifier', foreground: 'E2E8F0' },
        ],
        colors: {
            'editor.background': '#1E293B',
            'editor.foreground': '#E2E8F0',
            'editorLineNumber.foreground': '#475569',
            'editorLineNumber.activeForeground': '#94A3B8',
            'editor.lineHighlightBackground': '#26364B',
            'editor.selectionBackground': '#0EA5E966',
            'editor.selectionHighlightBackground': '#0EA5E933',
            'editor.wordHighlightBackground': '#0EA5E92E',
            'editor.wordHighlightStrongBackground': '#10B9812E',
            'editor.findMatchBackground': '#F59E0B66',
            'editor.findMatchHighlightBackground': '#F59E0B33',
            'editorBracketMatch.background': '#0EA5E933',
            'editorBracketMatch.border': '#0EA5E9',
            'editorIndentGuide.background1': '#334155',
            'editorIndentGuide.activeBackground1': '#475569',
            'editorCursor.foreground': '#0EA5E9',
            'editorWidget.background': '#0F172A',
            'editorWidget.border': '#334155',
            'editorSuggestWidget.background': '#0F172A',
            'editorSuggestWidget.border': '#334155',
            'editorSuggestWidget.selectedBackground': '#1E293B',
            'editorGutter.background': '#1E293B',
            'scrollbarSlider.background': '#33415580',
            'scrollbarSlider.hoverBackground': '#475569AA',
        },
    });

    loader.config({ monaco });
    return monaco;
}
