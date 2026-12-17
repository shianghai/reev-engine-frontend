import { useEffect, useRef, useState } from 'react';
import Editor, { type OnMount } from '@monaco-editor/react';
import { EDITOR_THEME, setupMonaco, type EditorLanguage } from '../monacoSetup';
import { AlertCircle, CodeIcon } from './icons';

const monaco = setupMonaco();

/** A validation problem surfaced by the caller (Monaco has no YAML service). */
export interface EditorMarker {
    message: string;
    line: number;
    column?: number;
}

interface Props {
    value: string;
    onChange: (value: string) => void;
    language?: EditorLanguage;
    /** Shown in the editor chrome, e.g. `transformer.js`. */
    fileName?: string;
    placeholder?: string;
    height?: number;
    readOnly?: boolean;
    /** Externally produced errors (e.g. YAML parse failures) to underline. */
    markers?: EditorMarker[];
    /**
     * Fill the parent instead of using a fixed height. The parent must resolve
     * to a definite height (e.g. `flex: 1` inside a flex column with
     * `minHeight: 0`); Monaco then re-lays out as the window resizes.
     */
    fill?: boolean;
    /** Floor for `fill` mode so the editor never collapses on short viewports. */
    minHeight?: number;
}

const LANGUAGES: Record<EditorLanguage, { label: string; note: string; dialect: string; formattable: boolean }> = {
    javascript: {
        label: 'JavaScript only',
        note: 'JavaScript is the only supported language',
        dialect: 'ES2020',
        formattable: true,
    },
    yaml: {
        label: 'YAML',
        note: 'Plugin manifest — YAML 1.2',
        dialect: 'YAML 1.2',
        formattable: false,
    },
};

const MARKER_OWNER = 'reev-portal';

const chromeBtn: React.CSSProperties = {
    padding: '3px 9px', fontSize: 10, fontWeight: 600, color: '#94A3B8', background: 'transparent',
    border: '1px solid #334155', borderRadius: 5, cursor: 'pointer',
};

/**
 * Monaco-backed code editor. Only JavaScript (transformer sources — the engine
 * evaluates them as plain JS) and YAML (plugin manifests) are available.
 */
export function CodeEditor({
    value, onChange, language = 'javascript', fileName = 'transformer.js', placeholder,
    height = 380, readOnly = false, markers, fill = false, minHeight = 260,
}: Props) {
    const editorRef = useRef<Parameters<OnMount>[0] | null>(null);
    const [ready, setReady] = useState(false);
    const [pos, setPos] = useState({ line: 1, column: 1 });
    const [problems, setProblems] = useState(0);
    const lang = LANGUAGES[language];

    const onMount: OnMount = (editor, m) => {
        editorRef.current = editor;
        setReady(true);
        editor.onDidChangeCursorPosition((e) =>
            setPos({ line: e.position.lineNumber, column: e.position.column }));

        const model = editor.getModel();
        const refreshProblems = () => {
            if (!model) return;
            setProblems(m.editor.getModelMarkers({ resource: model.uri })
                .filter((mk) => mk.severity === m.MarkerSeverity.Error).length);
        };
        m.editor.onDidChangeMarkers(refreshProblems);
        refreshProblems();
    };

    // Push caller-supplied problems (YAML parse errors) into the gutter.
    useEffect(() => {
        const model = editorRef.current?.getModel();
        if (!model) return;
        monaco.editor.setModelMarkers(model, MARKER_OWNER, (markers || []).map((mk) => {
            const column = mk.column ?? 1;
            return {
                message: mk.message,
                severity: monaco.MarkerSeverity.Error,
                startLineNumber: mk.line,
                startColumn: column,
                endLineNumber: mk.line,
                endColumn: model.getLineMaxColumn(Math.min(mk.line, model.getLineCount())),
            };
        }));
    }, [markers, ready]);

    // Keep the layout correct when the surrounding panel resizes.
    useEffect(() => {
        const onResize = () => editorRef.current?.layout();
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    const format = () => void editorRef.current?.getAction('editor.action.formatDocument')?.run();
    const showPlaceholder = ready && !value && !!placeholder;

    return (
        <div style={{
            border: `1px solid ${readOnly ? '#334155' : '#0EA5E9'}`, borderRadius: 10, overflow: 'hidden',
            background: '#1E293B', display: 'flex', flexDirection: 'column',
            ...(fill ? { flex: 1, minHeight } : {}),
        }}>
            {/* Chrome — names the file and states the language constraint */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 12px', background: '#0F172A', borderBottom: '1px solid #334155', flexShrink: 0 }}>
                <CodeIcon size={12} color="#64748B" />
                <span style={{ fontSize: 11, fontFamily: "'JetBrains Mono',monospace", color: '#94A3B8' }}>{fileName}</span>
                <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', padding: '2px 7px', borderRadius: 4, background: '#FBBF2419', color: '#FBBF24', border: '1px solid #FBBF2440' }}>
                    {lang.label}
                </span>
                {readOnly && (
                    <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', padding: '2px 7px', borderRadius: 4, background: '#33415580', color: '#94A3B8' }}>
                        Read only
                    </span>
                )}
                <div style={{ flex: 1 }} />
                {problems > 0 && (
                    <span style={{ fontSize: 10, fontWeight: 600, color: '#F87171', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <AlertCircle size={11} color="#F87171" /> {problems} error{problems === 1 ? '' : 's'}
                    </span>
                )}
                {!readOnly && lang.formattable && <button onClick={format} style={chromeBtn}>Format</button>}
            </div>

            <div style={{ position: 'relative', ...(fill ? { flex: 1, minHeight: 0 } : { height }) }}>
                <Editor
                    height="100%"
                    language={language}
                    theme={EDITOR_THEME}
                    value={value}
                    onChange={(v) => onChange(v ?? '')}
                    onMount={onMount}
                    loading={<span style={{ fontSize: 11, color: '#64748B' }}>Loading editor…</span>}
                    options={{
                        readOnly,
                        domReadOnly: readOnly,
                        fontFamily: "'JetBrains Mono',monospace",
                        fontSize: 12,
                        lineHeight: 20,
                        tabSize: 2,
                        insertSpaces: true,
                        minimap: { enabled: false },
                        scrollBeyondLastLine: false,
                        automaticLayout: true,
                        padding: { top: 12, bottom: 12 },
                        renderLineHighlight: 'all',
                        // Highlighting: selection matches, symbol occurrences and
                        // bracket pairs all light up as you move through the code.
                        selectionHighlight: true,
                        occurrencesHighlight: 'singleFile',
                        matchBrackets: 'always',
                        bracketPairColorization: { enabled: true },
                        guides: { bracketPairs: true, indentation: true, highlightActiveIndentation: true },
                        smoothScrolling: true,
                        cursorBlinking: 'smooth',
                        roundedSelection: true,
                        wordWrap: 'on',
                        fixedOverflowWidgets: true,
                        scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
                    }}
                />
                {showPlaceholder && (
                    <pre
                        onClick={() => editorRef.current?.focus()}
                        style={{ position: 'absolute', top: 12, left: 62, margin: 0, pointerEvents: 'none', fontFamily: "'JetBrains Mono',monospace", fontSize: 12, lineHeight: '20px', color: '#475569' }}
                    >
                        {placeholder}
                    </pre>
                )}
            </div>

            {/* Status bar */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '5px 12px', background: '#0F172A', borderTop: '1px solid #334155', fontSize: 10, fontFamily: "'JetBrains Mono',monospace", color: '#64748B', flexShrink: 0 }}>
                <span>Ln {pos.line}, Col {pos.column}</span>
                <span>{lang.dialect}</span>
                <div style={{ flex: 1 }} />
                <span>{lang.note}</span>
            </div>
        </div>
    );
}
