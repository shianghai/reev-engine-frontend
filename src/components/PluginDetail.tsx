import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import YAML from 'yaml';
import { api } from '../api';
import type { Category, Endpoint, Plugin, PluginSchema, ToastType } from '../types';
import {
    AlertCircle, CheckIcon, ChevronDown, ChevronLeft, CodeIcon, CopyIcon, EditIcon, FormIcon, PlusIcon, SaveIcon, TrashIcon, XIcon,
} from './icons';
import type { EditorMarker } from './CodeEditor';

// Monaco is a few megabytes; only pull it in when a code view is actually opened.
const CodeEditor = lazy(() => import('./CodeEditor').then((m) => ({ default: m.CodeEditor })));

const EditorFallback = () => (
    <div style={{ flex: 1, minHeight: 260, border: '1px solid #334155', borderRadius: 10, background: '#1E293B', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, color: '#64748B' }}>
        Loading editor…
    </div>
);

interface Props {
    plugin: Plugin;
    onPersist: (draft: Plugin) => Promise<void> | void;
    onDelete: () => void;
    onBack: () => void;
    toast: (msg: string, type?: ToastType) => void;
    /**
     * The plugin has not been created on the backend yet: the name is still
     * editable and the first Save is what creates it. Nothing is persisted
     * until then, so Delete is replaced by discarding the draft.
     */
    isNew?: boolean;
}

/** The name doubles as the plugin folder on disk, so keep it path-safe. */
const NAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/;

type Tab = 'config' | 'endpoints' | 'schemas' | 'transformer';

function pluginToYaml(plugin: Plugin): string {
    const obj: Record<string, unknown> = { ...plugin };
    delete obj['transformerCode'];
    return YAML.stringify(obj, { lineWidth: 120 });
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

const labelCell: React.CSSProperties = {
    padding: '10px 14px', background: '#F8FAFC', fontSize: 11, fontWeight: 600, color: '#64748B', display: 'flex', alignItems: 'center',
};
const input: React.CSSProperties = {
    width: '100%', padding: '6px 8px', border: '1px solid #E2E8F0', borderRadius: 5, fontSize: 12, outline: 'none',
};
const mono: React.CSSProperties = { ...input, fontFamily: "'JetBrains Mono',monospace" };
/** Width of the label column in the form tabs. */
const LABEL_COL = '170px';
const sectionLabel: React.CSSProperties = {
    fontSize: 11, fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.05em',
};

const checkbox = (checked: boolean, onToggle: () => void, hint: string) => (
    <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 12, color: '#475569', padding: '4px 6px' }}>
        <input type="checkbox" checked={checked} onChange={onToggle} /> {hint}
    </label>
);

export function PluginDetail({ plugin, onPersist, onDelete, onBack, toast, isNew = false }: Props) {
    const [draft, setDraft] = useState<Plugin>(() => clone(plugin));
    const [tab, setTab] = useState<Tab>('config');
    const [viewMode, setViewMode] = useState<'form' | 'yaml'>('form');
    const [expanded, setExpanded] = useState(-1);
    const [yamlText, setYamlText] = useState(() => pluginToYaml(plugin));
    const [yamlEditing, setYamlEditing] = useState(false);
    const [yamlValidated, setYamlValidated] = useState(false);
    const [yamlError, setYamlError] = useState<string | null>(null);
    // Monaco has no YAML language service, so parse errors are turned into
    // markers by hand from what the `yaml` package reports.
    const [yamlMarkers, setYamlMarkers] = useState<EditorMarker[]>([]);
    // Shared result of a backend validation run (required fields, name lock, …).
    const [validation, setValidation] = useState<{ errors: string[]; warnings: string[] } | null>(null);
    const [validating, setValidating] = useState(false);
    // Deleting a plugin is irreversible, so it goes through a confirm dialog.
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [deleting, setDeleting] = useState(false);
    // Category taxonomy from the engine. The two pickers read independent
    // lists: every category, and every subcategory. Left empty if the request
    // fails, in which case both fall back to free-text entry rather than
    // blocking the form.
    const [categories, setCategories] = useState<Category[]>([]);
    const [subcategories, setSubcategories] = useState<string[]>([]);

    useEffect(() => {
        let cancelled = false;
        api.listCategories(true)
            .then((catalog) => {
                if (cancelled) return;
                setCategories(catalog.categories);
                setSubcategories(catalog.subcategories ?? []);
            })
            .catch(() => { /* pickers degrade to free text */ });
        return () => { cancelled = true; };
    }, []);

    // Schemas declared by this plugin are valid endpoint categories too, so
    // they join the registry list in the picker.
    const localSchemaKeys = useMemo(
        () => (draft.schemas || []).map((s) => s.key).filter(Boolean),
        [draft.schemas],
    );

    const update = (partial: Partial<Plugin>) => setDraft((d) => ({ ...d, ...partial }));
    const updateEndpoint = (idx: number, partial: Partial<Endpoint>) =>
        setDraft((d) => ({
            ...d,
            endpoints: d.endpoints.map((ep, i) => {
                if (i !== idx) return ep;
                const next: Endpoint = { ...ep, ...partial };
                // An empty subcategory means "unset" — keep it out of the
                // manifest rather than writing `subcategory: ''` to the YAML.
                if (!next.subcategory) delete next.subcategory;
                return next;
            }),
        }));

    const persist = async (next?: Plugin, msg = isNew ? 'Plugin created' : 'Saved') => {
        const payload = next ?? draft;
        if (isNew) {
            const name = (payload.name || '').trim();
            if (!name) {
                toast('Enter a plugin name before saving', 'error');
                return;
            }
            if (!NAME_RE.test(name)) {
                toast('Name may only contain letters, digits, dot, dash and underscore', 'error');
                return;
            }
        }
        try {
            await onPersist(payload);
            toast(msg);
        } catch (e) {
            toast((e as Error).message, 'error');
        }
    };

    const toggleEnabled = () => {
        const next = { ...draft, enabled: !draft.enabled };
        setDraft(next);
        // While the plugin is still a draft there is nothing to save against;
        // the flag is written when the first Save creates it.
        if (isNew) return;
        void persist(next, next.enabled ? 'Enabled' : 'Disabled');
    };

    // ── Config ──
    const addIdProp = () => {
        const val = window.prompt('ID property path (e.g. title, platform.name):');
        if (!val) return;
        update({ idProps: [...(draft.idProps || []), val] });
    };

    // ── Endpoints ──
    const addEndpoint = () => {
        // `category` starts empty so the picker shows its placeholder and
        // validation asks for a real choice, rather than seeding an invalid one.
        const ep: Endpoint = { name: 'newEndpoint', path: '/path', category: '', method: 'GET', params: {}, searchParam: 'q', transformer: null, pagination: null, schemaMapper: [] };
        const next = { ...draft, endpoints: [...draft.endpoints, ep] };
        setDraft(next);
        setExpanded(draft.endpoints.length);
        toast('Endpoint added');
    };
    const removeEndpoint = (idx: number) => {
        setDraft((d) => ({ ...d, endpoints: d.endpoints.filter((_, i) => i !== idx) }));
        toast('Endpoint removed');
    };
    const addParam = (idx: number) => {
        const key = window.prompt('Parameter key:');
        if (!key) return;
        updateEndpoint(idx, { params: { ...(draft.endpoints[idx].params || {}), [key]: '' } });
    };
    const addMapper = (idx: number) => {
        const key = window.prompt('Schema mapper key:');
        if (!key) return;
        updateEndpoint(idx, { schemaMapper: [...(draft.endpoints[idx].schemaMapper || []), { [key]: '' }] });
    };

    // ── Schemas ──
    const addSchema = () => {
        const key = window.prompt('Schema key:');
        if (!key) return;
        update({ schemas: [...(draft.schemas || []), { key, description: '', fields: {} }] });
        toast('Schema added');
    };
    const addField = (si: number) => {
        const key = window.prompt('Field name:');
        if (!key) return;
        const type = window.prompt('Field type (String, Number, Boolean):', 'String') || 'String';
        const s = draft.schemas[si];
        const next = draft.schemas.map((x, i) => (i === si ? { ...x, fields: { ...x.fields, [key]: type } } : x));
        update({ schemas: next });
        void s;
    };

    // ── Validation (backend: required fields, structure, name immutability) ──
    // `plugin.name` is the on-disk folder name and can never change once the
    // plugin exists, so it is sent as the expected name. A draft that has not
    // been created yet validates against whatever name is currently typed.
    const runValidation = async (payload: { yaml?: string; manifest?: Plugin }): Promise<boolean> => {
        setValidating(true);
        try {
            const res = await api.validatePlugin({ ...payload, name: isNew ? draft.name : plugin.name });
            setValidation({ errors: res.errors, warnings: res.warnings });
            if (res.valid) {
                toast(res.warnings.length ? `Valid — ${res.warnings.length} warning(s)` : 'Plugin is valid');
            } else {
                toast(`Validation failed: ${res.errors.length} error(s)`, 'error');
            }
            return res.valid;
        } catch (e) {
            toast((e as Error).message, 'error');
            return false;
        } finally {
            setValidating(false);
        }
    };
    const validateForm = () => runValidation({ manifest: draft });

    // ── YAML ──
    const clearYamlStatus = () => { setYamlError(null); setYamlMarkers([]); setYamlValidated(false); };
    // `yaml` attaches a `linePos` to parse errors; use it to underline the
    // offending line in the editor instead of only showing a banner.
    const reportYamlError = (e: unknown) => {
        const err = e as Error & { linePos?: Array<{ line: number; col: number }> };
        const message = err.message.split('\n')[0];
        const at = err.linePos?.[0];
        setYamlError(message);
        setYamlMarkers([{ message, line: at?.line ?? 1, column: at?.col ?? 1 }]);
        setYamlValidated(false);
    };
    const enableYamlEdit = () => { setYamlEditing(true); setYamlText(pluginToYaml(draft)); clearYamlStatus(); };
    const cancelYamlEdit = () => { setYamlEditing(false); setYamlText(pluginToYaml(draft)); clearYamlStatus(); };
    const editYamlText = (text: string) => { setYamlText(text); setYamlError(null); setYamlMarkers([]); setYamlValidated(false); };
    const validateYaml = async () => {
        // 1. Client-side syntax check first, so parse errors underline the line.
        try {
            const parsed = YAML.parse(yamlText);
            if (!parsed || typeof parsed !== 'object') throw new Error('Invalid YAML: must be an object');
            clearYamlStatus(); setYamlValidated(true);
        } catch (e) {
            reportYamlError(e); setValidation(null); toast('YAML validation failed', 'error');
            return;
        }
        // 2. Backend field/structure/name validation on the parsed manifest.
        await runValidation({ yaml: yamlText });
    };
    const applyYaml = async () => {
        let parsed: any;
        try {
            parsed = YAML.parse(yamlText);
            if (!parsed || typeof parsed !== 'object') throw new Error('Invalid YAML: must be an object');
        } catch (e) {
            reportYamlError(e);
            toast('Fix YAML errors before saving', 'error');
            return;
        }
        // Block saving an invalid manifest (missing fields, changed name, …).
        const ok = await runValidation({ yaml: yamlText });
        if (!ok) return;
        const merged: Plugin = { ...draft, ...parsed, transformerCode: draft.transformerCode };
        setDraft(merged);
        setYamlEditing(false); clearYamlStatus();
        await persist(merged, 'YAML saved and applied');
    };
    const copyYaml = () => {
        const text = yamlEditing ? yamlText : pluginToYaml(draft);
        void navigator.clipboard.writeText(text).then(() => toast('YAML copied'));
    };

    const tabBtn = (t: Tab, label: string) => (
        <button
            onClick={() => setTab(t)}
            style={{ padding: '10px 16px', fontSize: 12, fontWeight: 600, border: 'none', cursor: 'pointer', borderBottom: `2px solid ${tab === t ? '#0EA5E9' : 'transparent'}`, color: tab === t ? '#0EA5E9' : '#64748B', background: 'transparent' }}
        >
            {label}
        </button>
    );
    const viewBtn = (v: 'form' | 'yaml', label: string, icon: React.ReactNode) => (
        <button
            onClick={() => { setViewMode(v); if (v === 'yaml') { setYamlText(pluginToYaml(draft)); setYamlEditing(false); clearYamlStatus(); } }}
            style={{ padding: '6px 18px', fontSize: 12, fontWeight: 600, border: 'none', borderRadius: 5, cursor: 'pointer', transition: 'all 0.15s', background: viewMode === v ? 'white' : 'transparent', color: viewMode === v ? '#0F172A' : '#64748B', display: 'flex', alignItems: 'center', gap: 5 }}
        >
            {icon}
            {label}
        </button>
    );

    // Validate + Save for the form view. Every tab edits the same draft, so the
    // pair is identical across tabs and sits at the top right of each one.
    const formActions = (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <button onClick={validateForm} disabled={validating} style={{ padding: '6px 14px', background: '#F0F9FF', color: '#0369A1', border: '1px solid #BAE6FD', borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: validating ? 'default' : 'pointer', opacity: validating ? 0.6 : 1, display: 'flex', alignItems: 'center', gap: 4 }}>
                <CheckIcon size={12} color="#0369A1" strokeWidth={2.5} /> {validating ? 'Validating…' : 'Validate'}
            </button>
            <button onClick={() => void persist(undefined, 'Saved')} style={{ padding: '6px 14px', background: '#10B981', color: 'white', border: 'none', borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
                <SaveIcon size={12} color="white" /> {isNew ? 'Create plugin' : 'Save'}
            </button>
        </div>
    );

    // The YAML and Transformer views are full-height editors; every other view
    // is ordinary scrolling content.
    const isCodeView = viewMode === 'yaml' || tab === 'transformer';

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            {/* Header */}
            <div style={{ padding: '14px 28px', borderBottom: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0, background: 'white' }}>
                <button onClick={onBack} style={{ width: 30, height: 30, border: '1px solid #E2E8F0', borderRadius: 7, background: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <ChevronLeft size={15} color="#64748B" />
                </button>
                <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 16, fontWeight: 700 }}>{draft.displayName}</span>
                        <span style={{ fontSize: 10, color: '#94A3B8', fontFamily: "'JetBrains Mono',monospace", background: '#F1F5F9', padding: '2px 7px', borderRadius: 4 }}>{draft.name || 'unnamed'}</span>
                        {isNew && (
                            <span style={{ fontSize: 10, fontWeight: 700, color: '#B45309', background: '#FEF3C7', border: '1px solid #FDE68A', padding: '2px 7px', borderRadius: 4 }}>Unsaved</span>
                        )}
                        <span style={{ fontSize: 10, color: '#94A3B8', fontFamily: "'JetBrains Mono',monospace" }}>v{draft.version}</span>
                    </div>
                </div>
                <button onClick={toggleEnabled} style={{ width: 38, height: 20, borderRadius: 10, border: 'none', cursor: 'pointer', position: 'relative', transition: 'background 0.2s', background: draft.enabled ? '#0EA5E9' : '#CBD5E1' }}>
                    <div style={{ width: 16, height: 16, borderRadius: '50%', background: 'white', position: 'absolute', top: 2, transition: 'left 0.2s', left: draft.enabled ? 18 : 2, boxShadow: '0 1px 3px rgba(0,0,0,0.15)' }} />
                </button>
                <button onClick={() => (isNew ? onDelete() : setConfirmDelete(true))} style={{ padding: '6px 12px', background: 'white', color: '#EF4444', border: '1px solid #FECACA', borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
                    {isNew ? <XIcon size={12} color="#EF4444" strokeWidth={2.5} /> : <TrashIcon size={12} color="#EF4444" />} {isNew ? 'Discard' : 'Delete'}
                </button>
            </div>

            {confirmDelete && (
                <ConfirmDeleteDialog
                    plugin={draft}
                    busy={deleting}
                    onCancel={() => setConfirmDelete(false)}
                    onConfirm={async () => {
                        setDeleting(true);
                        try {
                            await onDelete();
                            // On success the parent unmounts this view; if it does
                            // not, close the dialog so it is not left hanging.
                            setConfirmDelete(false);
                        } finally {
                            setDeleting(false);
                        }
                    }}
                />
            )}

            {/* View switcher */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '10px 28px', background: 'white', borderBottom: '1px solid #E2E8F0', flexShrink: 0 }}>
                <div style={{ display: 'flex', background: '#E2E8F0', borderRadius: 7, padding: 3 }}>
                    {viewBtn('form', 'Form', <FormIcon size={12} />)}
                    {viewBtn('yaml', 'YAML', <ChevronDown size={12} style={{ transform: 'rotate(-90deg)' }} />)}
                </div>
            </div>

            {/* Form tabs */}
            {viewMode === 'form' && (
                <div style={{ display: 'flex', borderBottom: '1px solid #E2E8F0', padding: '0 28px', background: 'white', flexShrink: 0 }}>
                    {tabBtn('config', 'Config')}
                    {tabBtn('endpoints', 'Endpoints')}
                    {tabBtn('schemas', 'Schemas')}
                    {tabBtn('transformer', 'Transformer')}
                </div>
            )}

            {/* Content — the code views own the remaining height instead of
                scrolling, so the editor grows with the window. */}
            <div style={{
                flex: 1, minHeight: 0, padding: '20px 28px 28px',
                ...(isCodeView
                    ? { display: 'flex', flexDirection: 'column', overflow: 'hidden' }
                    : { overflowY: 'auto' }),
            }}>
                {validation && (validation.errors.length > 0 || validation.warnings.length > 0) && (
                    <ValidationPanel
                        errors={validation.errors}
                        warnings={validation.warnings}
                        onClose={() => setValidation(null)}
                    />
                )}
                {viewMode === 'form' && tab === 'config' && (
                    <ConfigTab draft={draft} update={update} addIdProp={addIdProp} actions={formActions} nameEditable={isNew} />
                )}
                {viewMode === 'form' && tab === 'endpoints' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                            <div style={sectionLabel}>{draft.endpoints.length} Endpoints</div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <button onClick={addEndpoint} style={{ padding: '6px 14px', background: '#0EA5E9', color: 'white', border: 'none', borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
                                    <PlusIcon size={12} color="white" strokeWidth={2.5} /> Add Endpoint
                                </button>
                                {formActions}
                            </div>
                        </div>
                        {draft.endpoints.map((ep, idx) => (
                            <EndpointRow
                                key={idx}
                                ep={ep}
                                expanded={expanded === idx}
                                onToggle={() => setExpanded(expanded === idx ? -1 : idx)}
                                onRemove={() => removeEndpoint(idx)}
                                onChange={(partial) => updateEndpoint(idx, partial)}
                                onAddParam={() => addParam(idx)}
                                onAddMapper={() => addMapper(idx)}
                                categories={categories}
                                subcategories={subcategories}
                                localSchemaKeys={localSchemaKeys}
                            />
                        ))}
                    </div>
                )}
                {viewMode === 'form' && tab === 'schemas' && (
                    <SchemasTab draft={draft} update={update} addSchema={addSchema} addField={addField} toast={toast} actions={formActions} />
                )}
                {viewMode === 'form' && tab === 'transformer' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1, minHeight: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <div style={sectionLabel}>Transformer Function</div>
                                <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 4, background: '#FFFBEB', color: '#B45309', display: 'flex', alignItems: 'center', gap: 4 }}>
                                    <CodeIcon size={10} color="#B45309" /> JavaScript only
                                </span>
                            </div>
                            {formActions}
                        </div>
                        <div style={{ fontSize: 11, color: '#64748B', lineHeight: 1.6, flexShrink: 0 }}>
                            The engine evaluates this source as plain ES2020 JavaScript — no TypeScript,
                            JSX or other languages are supported.
                        </div>
                        <Suspense fallback={<EditorFallback />}>
                            <CodeEditor
                                language="javascript"
                                value={draft.transformerCode || ''}
                                onChange={(code) => update({ transformerCode: code })}
                                fileName={`${draft.name}.transformer.js`}
                                fill
                                placeholder={'function myTransformer(rawData) {\n  // Transform the raw API response\n  return rawData;\n}'}
                            />
                        </Suspense>
                    </div>
                )}

                {viewMode === 'yaml' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1, minHeight: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexShrink: 0, flexWrap: 'wrap' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <div style={sectionLabel}>Full Plugin YAML</div>
                                {yamlEditing && (
                                    <span style={{ fontSize: 10, fontWeight: 500, padding: '2px 8px', borderRadius: 4, background: '#FFF7ED', color: '#C2410C', display: 'flex', alignItems: 'center', gap: 3 }}>
                                        <EditIcon size={10} color="#C2410C" /> Editing
                                    </span>
                                )}
                                {yamlValidated && !yamlError && (
                                    <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 4, background: '#ECFDF5', color: '#059669', display: 'flex', alignItems: 'center', gap: 3 }}>
                                        <CheckIcon size={10} color="#059669" strokeWidth={2.5} /> Valid YAML
                                    </span>
                                )}
                                {yamlError && (
                                    <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 4, background: '#FEF2F2', color: '#EF4444', display: 'flex', alignItems: 'center', gap: 3 }}>
                                        <AlertCircle size={10} color="#EF4444" strokeWidth={2.5} /> {yamlError}
                                    </span>
                                )}
                            </div>
                            <div style={{ display: 'flex', gap: 6 }}>
                                <button onClick={copyYaml} style={{ padding: '5px 12px', background: '#F1F5F9', color: '#64748B', border: '1px solid #E2E8F0', borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
                                    <CopyIcon size={11} /> Copy
                                </button>
                                {!yamlEditing ? (
                                    <>
                                        <button onClick={validateYaml} disabled={validating} style={{ padding: '5px 12px', background: '#F0F9FF', color: '#0369A1', border: '1px solid #BAE6FD', borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: validating ? 'default' : 'pointer', opacity: validating ? 0.6 : 1, display: 'flex', alignItems: 'center', gap: 4 }}>
                                            <CheckIcon size={11} color="#0369A1" /> Validate
                                        </button>
                                        <button onClick={enableYamlEdit} style={{ padding: '5px 12px', background: 'white', color: '#0F172A', border: '1px solid #E2E8F0', borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
                                            <EditIcon size={11} /> Edit
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        <button onClick={validateYaml} disabled={validating} style={{ padding: '5px 12px', background: '#F0F9FF', color: '#0369A1', border: '1px solid #BAE6FD', borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: validating ? 'default' : 'pointer', opacity: validating ? 0.6 : 1, display: 'flex', alignItems: 'center', gap: 4 }}>
                                            <CheckIcon size={11} color="#0369A1" /> Validate
                                        </button>
                                        <button onClick={applyYaml} style={{ padding: '5px 12px', background: '#10B981', color: 'white', border: 'none', borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
                                            <SaveIcon size={11} color="white" /> Save
                                        </button>
                                        <button onClick={cancelYamlEdit} style={{ padding: '5px 12px', background: '#F1F5F9', color: '#64748B', border: '1px solid #E2E8F0', borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
                                    </>
                                )}
                            </div>
                        </div>
                        <Suspense fallback={<EditorFallback />}>
                            <CodeEditor
                                language="yaml"
                                value={yamlEditing ? yamlText : pluginToYaml(draft)}
                                onChange={editYamlText}
                                fileName={`${draft.name}.yaml`}
                                fill
                                readOnly={!yamlEditing}
                                markers={yamlMarkers}
                            />
                        </Suspense>
                    </div>
                )}
            </div>
        </div>
    );
}

// ─── Delete confirmation dialog ──────────────────────────────────────────────
function ConfirmDeleteDialog({
    plugin, busy, onCancel, onConfirm,
}: {
    plugin: Plugin;
    busy: boolean;
    onCancel: () => void;
    onConfirm: () => void;
}) {
    return (
        <div
            onClick={busy ? undefined : onCancel}
            style={{
                position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', display: 'flex',
                alignItems: 'center', justifyContent: 'center', padding: 24, zIndex: 1000,
            }}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                style={{ width: '100%', maxWidth: 420, background: 'white', borderRadius: 12, boxShadow: '0 20px 40px rgba(0,0,0,0.25)', overflow: 'hidden' }}
            >
                <div style={{ padding: '20px 22px', display: 'flex', gap: 14 }}>
                    <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#FEF2F2', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <TrashIcon size={18} color="#EF4444" />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 15, fontWeight: 700, color: '#0F172A' }}>Delete plugin?</div>
                        <p style={{ fontSize: 13, color: '#64748B', lineHeight: 1.5, margin: '6px 0 0' }}>
                            This permanently removes{' '}
                            <span style={{ fontWeight: 600, color: '#0F172A' }}>{plugin.displayName}</span>{' '}
                            (<span style={{ fontFamily: "'JetBrains Mono',monospace" }}>{plugin.name}</span>),
                            its endpoints, schemas and transformer. This action cannot be undone.
                        </p>
                    </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, padding: '14px 22px', background: '#F8FAFC', borderTop: '1px solid #E2E8F0' }}>
                    <button
                        onClick={onCancel}
                        disabled={busy}
                        style={{ padding: '8px 16px', background: 'white', color: '#475569', border: '1px solid #E2E8F0', borderRadius: 7, fontSize: 12, fontWeight: 600, cursor: busy ? 'default' : 'pointer' }}
                    >
                        Cancel
                    </button>
                    <button
                        onClick={onConfirm}
                        disabled={busy}
                        style={{ padding: '8px 16px', background: '#EF4444', color: 'white', border: 'none', borderRadius: 7, fontSize: 12, fontWeight: 600, cursor: busy ? 'default' : 'pointer', opacity: busy ? 0.7 : 1, display: 'flex', alignItems: 'center', gap: 6 }}
                    >
                        <TrashIcon size={12} color="white" /> {busy ? 'Deleting…' : 'Delete plugin'}
                    </button>
                </div>
            </div>
        </div>
    );
}

// ─── Config tab ──────────────────────────────────────────────────────────────
function ConfigTab({
    draft, update, addIdProp, actions, nameEditable = false,
}: {
    draft: Plugin;
    update: (p: Partial<Plugin>) => void;
    addIdProp: () => void;
    /** Validate + Save, rendered at the top right of the tab. */
    actions?: React.ReactNode;
    /** Only true for a plugin that has not been created yet. */
    nameEditable?: boolean;
}) {
    // Labels read as plain English; the manifest path they map to is kept as a
    // tooltip so the form stays traceable to the YAML view.
    const row = (label: string, path: string, control: React.ReactNode, last = false) => (
        <div style={{ display: 'grid', gridTemplateColumns: `${LABEL_COL} 1fr`, borderBottom: last ? 'none' : '1px solid #F1F5F9' }}>
            <div style={labelCell} title={path}>{label}</div>
            <div style={{ padding: '4px 8px' }}>{control}</div>
        </div>
    );
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                <div style={sectionLabel}>General</div>
                {actions}
            </div>
            <div style={{ background: 'white', borderRadius: 10, border: '1px solid #E2E8F0', overflow: 'hidden', maxWidth: 640 }}>
                {nameEditable ? (
                    row('Name', 'name — becomes the plugin folder on disk and cannot be changed later',
                        <input
                            style={mono}
                            value={draft.name}
                            autoFocus
                            placeholder="my-plugin"
                            onChange={(e) => update({ name: e.target.value.trim() })}
                        />)
                ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: `${LABEL_COL} 1fr`, borderBottom: '1px solid #F1F5F9' }}>
                        <div style={labelCell} title="name — fixed, matches the plugin folder on disk">Name</div>
                        <div style={{ padding: '10px 14px', fontSize: 13, fontFamily: "'JetBrains Mono',monospace", color: '#94A3B8' }}>{draft.name}</div>
                    </div>
                )}
                {row('Display Name', 'displayName', <input style={input} value={draft.displayName} onChange={(e) => update({ displayName: e.target.value })} />)}
                {row('Version', 'version', <input style={input} value={draft.version} onChange={(e) => update({ version: e.target.value })} />)}
                {row('Base URL', 'baseUrl', <input style={mono} value={draft.baseUrl} onChange={(e) => update({ baseUrl: e.target.value })} />)}
                {row('Enabled', 'enabled', checkbox(draft.enabled, () => update({ enabled: !draft.enabled }), 'Plugin runs during searches'))}
                {row('Persist Results', 'persist', checkbox(draft.persist, () => update({ persist: !draft.persist }), 'Save results to database'))}
                {row('Behavior Type', 'behavior.type',
                    <select style={{ ...mono, cursor: 'pointer', background: 'white' }} value={String(draft.behavior?.type || 'standard')} onChange={(e) => update({ behavior: { ...draft.behavior, type: e.target.value } })}>
                        <option value="standard">standard</option>
                        <option value="ai_enriched">ai_enriched</option>
                        <option value="custom">custom</option>
                        <option value="proxy">proxy</option>
                    </select>,
                )}
                <div style={{ display: 'grid', gridTemplateColumns: `${LABEL_COL} 1fr` }}>
                    <div style={{ ...labelCell, alignItems: 'flex-start', paddingTop: 12 }} title="idProps">ID Properties</div>
                    <div style={{ padding: '8px 8px' }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center' }}>
                            {(draft.idProps || []).map((ip, i) => (
                                <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 3, padding: '3px 8px', background: '#F1F5F9', border: '1px solid #E2E8F0', borderRadius: 4, fontSize: 11, fontFamily: "'JetBrains Mono',monospace", color: '#475569' }}>
                                    {ip}
                                    <button onClick={() => update({ idProps: draft.idProps.filter((_, idx) => idx !== i) })} style={{ width: 14, height: 14, border: 'none', background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, opacity: 0.5 }}>
                                        <XIcon size={9} color="#EF4444" strokeWidth={2.5} />
                                    </button>
                                </span>
                            ))}
                            <button onClick={addIdProp} style={{ padding: '3px 8px', background: '#EFF6FF', color: '#2563EB', border: '1px solid #BFDBFE', borderRadius: 4, fontSize: 10, fontWeight: 600, cursor: 'pointer' }}>+ Add</button>
                        </div>
                    </div>
                </div>
            </div>

            <div style={{ ...sectionLabel, marginTop: 4 }}>Authentication</div>
            <div style={{ background: 'white', borderRadius: 10, border: '1px solid #E2E8F0', overflow: 'hidden', maxWidth: 640 }}>
                {row('Auth Type', 'auth.type',
                    <select style={{ ...input, cursor: 'pointer', background: 'white' }} value={String(draft.auth?.type || 'apiKey')} onChange={(e) => update({ auth: { ...draft.auth, type: e.target.value } })}>
                        <option value="apiKey">apiKey</option>
                        <option value="query_param">query_param</option>
                        <option value="bearer">bearer</option>
                        <option value="header">header</option>
                        <option value="basic">basic</option>
                        <option value="oauth2">oauth2</option>
                        <option value="none">none</option>
                    </select>,
                )}
                {row('Environment Variable', 'auth.envVar', <input style={mono} value={String(draft.auth?.envVar || '')} onChange={(e) => update({ auth: { ...draft.auth, envVar: e.target.value } })} />, true)}
            </div>

            <div style={{ ...sectionLabel, marginTop: 4 }}>Trust</div>
            <div style={{ background: 'white', borderRadius: 10, border: '1px solid #E2E8F0', overflow: 'hidden', maxWidth: 640 }}>
                {row('Source Score', 'trustScore.source',
                    <input type="number" min={0} max={10} step={0.5} style={{ ...input, width: 120 }} value={draft.trustScore?.source ?? 5} onChange={(e) => update({ trustScore: { ...draft.trustScore, source: parseFloat(e.target.value) || 0 } })} />,
                )}
                {row('Tier', 'trustScore.tier',
                    <select style={{ ...input, cursor: 'pointer', background: 'white' }} value={String(draft.trustScore?.tier || 'free_structured')} onChange={(e) => update({ trustScore: { ...draft.trustScore, tier: e.target.value } })}>
                        <option value="paid_structured">paid_structured</option>
                        <option value="free_structured">free_structured</option>
                        <option value="free_unstructured">free_unstructured</option>
                    </select>, true,
                )}
            </div>

        </div>
    );
}

// ─── Validation results panel ────────────────────────────────────────────────
function ValidationPanel({
    errors, warnings, onClose,
}: {
    errors: string[];
    warnings: string[];
    onClose: () => void;
}) {
    const ok = errors.length === 0;
    return (
        <div style={{
            flexShrink: 0, marginBottom: 14, borderRadius: 10, overflow: 'hidden',
            border: `1px solid ${ok ? '#A7F3D0' : '#FECACA'}`, background: ok ? '#ECFDF5' : '#FEF2F2',
        }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', borderBottom: `1px solid ${ok ? '#A7F3D0' : '#FECACA'}` }}>
                {ok
                    ? <CheckIcon size={14} color="#059669" strokeWidth={2.5} />
                    : <AlertCircle size={14} color="#EF4444" strokeWidth={2.5} />}
                <span style={{ fontSize: 12, fontWeight: 700, color: ok ? '#059669' : '#B91C1C' }}>
                    {ok ? 'Valid' : `${errors.length} error${errors.length > 1 ? 's' : ''}`}
                    {warnings.length > 0 && ` · ${warnings.length} warning${warnings.length > 1 ? 's' : ''}`}
                </span>
                <button onClick={onClose} style={{ marginLeft: 'auto', width: 20, height: 20, border: 'none', background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0.6 }}>
                    <XIcon size={11} color="#64748B" />
                </button>
            </div>
            <div style={{ maxHeight: 180, overflowY: 'auto', padding: '8px 14px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                {errors.map((e, i) => (
                    <div key={`e${i}`} style={{ fontSize: 11, color: '#B91C1C', fontFamily: "'JetBrains Mono',monospace", lineHeight: 1.5 }}>• {e}</div>
                ))}
                {warnings.map((w, i) => (
                    <div key={`w${i}`} style={{ fontSize: 11, color: '#B45309', fontFamily: "'JetBrains Mono',monospace", lineHeight: 1.5 }}>⚠ {w}</div>
                ))}
            </div>
        </div>
    );
}

// ─── Category / subcategory pickers ──────────────────────────────────────────

/** Sentinel option value for "type my own subcategory". */
const CUSTOM_SUBCATEGORY = '__custom__';

/**
 * Category picker — one flat list of every category the engine covers, plus any
 * schemas this plugin declares locally. An unrecognised value already on the
 * endpoint is kept as its own option so opening the form can never silently
 * drop it.
 */
function CategorySelect({
    value, categories, localSchemaKeys, onChange, style,
}: {
    value: string;
    categories: Category[];
    localSchemaKeys: string[];
    onChange: (next: string) => void;
    style: React.CSSProperties;
}) {
    const known = useMemo(
        () => new Set([...categories.map((c) => c.key), ...localSchemaKeys]),
        [categories, localSchemaKeys],
    );

    // Taxonomy unavailable — fall back to the plain text field it replaced.
    if (categories.length === 0) {
        return <input style={style} value={value} onChange={(e) => onChange(e.target.value)} />;
    }

    return (
        <select style={{ ...style, cursor: 'pointer', background: 'white' }} value={value} onChange={(e) => onChange(e.target.value)}>
            <option value="">— Select a category —</option>
            {value && !known.has(value) && <option value={value}>{value} (unknown)</option>}
            {categories.map((c) => (
                <option key={c.key} value={c.key} title={c.description}>
                    {c.label} ({c.key})
                </option>
            ))}
            {localSchemaKeys.map((k) => <option key={k} value={k}>{k}</option>)}
        </select>
    );
}

/**
 * Subcategory picker — one flat list of every subcategory the engine
 * recognises, independent of the chosen category: the two are separate
 * vocabularies and any pairing is allowed. The list is open (the engine accepts
 * any string), so "Custom…" switches to free text, and a value outside the list
 * stays editable.
 */
function SubcategorySelect({
    value, subcategories, onChange, style,
}: {
    value: string;
    subcategories: string[];
    onChange: (next: string) => void;
    style: React.CSSProperties;
}) {
    const [custom, setCustom] = useState(false);
    const freeText = custom || (!!value && !subcategories.includes(value));

    // Taxonomy unavailable — plain text entry.
    if (subcategories.length === 0) {
        return (
            <input style={style} placeholder="(none)" value={value} onChange={(e) => onChange(e.target.value)} />
        );
    }
    if (freeText) {
        return (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input
                    style={{ ...style, flex: 1 }}
                    autoFocus={custom}
                    placeholder="Custom subcategory"
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                />
                <button
                    onClick={() => { setCustom(false); onChange(''); }}
                    style={{ padding: '4px 8px', background: '#F1F5F9', color: '#64748B', border: '1px solid #E2E8F0', borderRadius: 4, fontSize: 10, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}
                >
                    Use list
                </button>
            </div>
        );
    }
    return (
        <select
            style={{ ...style, cursor: 'pointer', background: 'white' }}
            value={value}
            onChange={(e) => {
                if (e.target.value === CUSTOM_SUBCATEGORY) { setCustom(true); onChange(''); return; }
                onChange(e.target.value);
            }}
        >
            <option value="">— None —</option>
            {subcategories.map((s) => <option key={s} value={s}>{s}</option>)}
            <option value={CUSTOM_SUBCATEGORY}>Custom…</option>
        </select>
    );
}

// ─── Endpoint row ────────────────────────────────────────────────────────────
function EndpointRow({
    ep, expanded, onToggle, onRemove, onChange, onAddParam, onAddMapper, categories, subcategories, localSchemaKeys,
}: {
    ep: Endpoint;
    expanded: boolean;
    onToggle: () => void;
    onRemove: () => void;
    onChange: (p: Partial<Endpoint>) => void;
    onAddParam: () => void;
    onAddMapper: () => void;
    categories: Category[];
    subcategories: string[];
    localSchemaKeys: string[];
}) {
    const cellLabel: React.CSSProperties = { padding: '8px 14px', background: '#F8FAFC', fontSize: 11, fontWeight: 600, color: '#64748B' };
    const smallInput: React.CSSProperties = { width: '100%', padding: '5px 8px', border: '1px solid #E2E8F0', borderRadius: 5, fontSize: 12, fontFamily: "'JetBrains Mono',monospace", outline: 'none' };
    const gridRow = (label: string, path: string, control: React.ReactNode) => (
        <div style={{ display: 'grid', gridTemplateColumns: `${LABEL_COL} 1fr`, borderBottom: '1px solid #F1F5F9' }}>
            <div style={cellLabel} title={path}>{label}</div>
            <div style={{ padding: '4px 8px' }}>{control}</div>
        </div>
    );
    const params = ep.params || {};
    const mapper = ep.schemaMapper || [];
    return (
        <div style={{ background: 'white', borderRadius: 10, border: '1px solid #E2E8F0', overflow: 'hidden' }}>
            <div onClick={onToggle} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', cursor: 'pointer' }}>
                <span style={{ fontSize: 10, fontWeight: 700, padding: '3px 8px', borderRadius: 4, background: '#DBEAFE', color: '#1D4ED8', fontFamily: "'JetBrains Mono',monospace" }}>{ep.method}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ fontSize: 13, fontWeight: 600 }}>{ep.name}</span>
                    <span style={{ fontSize: 11, color: '#64748B', fontFamily: "'JetBrains Mono',monospace", marginLeft: 8 }}>{ep.path}</span>
                </div>
                <span style={{ fontSize: 10, color: '#64748B', background: '#F1F5F9', padding: '2px 8px', borderRadius: 4 }}>
                    {ep.category || 'no category'}
                </span>
                {ep.subcategory && (
                    <span style={{ fontSize: 10, color: '#0369A1', background: '#F0F9FF', border: '1px solid #BAE6FD', padding: '1px 7px', borderRadius: 4 }}>
                        {ep.subcategory}
                    </span>
                )}
                <button onClick={(e) => { e.stopPropagation(); onRemove(); }} style={{ width: 24, height: 24, border: '1px solid #E2E8F0', borderRadius: 5, background: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <XIcon size={11} color="#EF4444" />
                </button>
                <ChevronDown size={14} color="#94A3B8" style={{ transition: 'transform 0.2s', transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)' }} />
            </div>
            {expanded && (
                <div style={{ borderTop: '1px solid #E2E8F0' }}>
                    {gridRow('Name', 'name', <input style={smallInput} value={ep.name} onChange={(e) => onChange({ name: e.target.value })} />)}
                    {gridRow('Path', 'path', <input style={smallInput} value={ep.path} onChange={(e) => onChange({ path: e.target.value })} />)}
                    {gridRow('Method', 'method',
                        <select style={{ ...smallInput, width: 120 }} value={ep.method} onChange={(e) => onChange({ method: e.target.value })}>
                            <option value="GET">GET</option><option value="POST">POST</option><option value="PUT">PUT</option><option value="DELETE">DELETE</option>
                        </select>,
                    )}
                    {gridRow('Category', 'category',
                        <CategorySelect
                            value={ep.category}
                            categories={categories}
                            localSchemaKeys={localSchemaKeys}
                            onChange={(category) => onChange({ category })}
                            style={{ ...smallInput, fontFamily: 'inherit' }}
                        />,
                    )}
                    {gridRow('Subcategory', 'subcategory',
                        <SubcategorySelect
                            value={ep.subcategory || ''}
                            subcategories={subcategories}
                            onChange={(subcategory) => onChange({ subcategory })}
                            style={{ ...smallInput, fontFamily: 'inherit' }}
                        />,
                    )}
                    {gridRow('Search Parameter', 'searchParam', <input style={smallInput} value={ep.searchParam || ''} onChange={(e) => onChange({ searchParam: e.target.value })} />)}
                    {gridRow('Transformer', 'transformer', <input style={smallInput} placeholder="(none)" value={String(ep.transformer || '')} onChange={(e) => onChange({ transformer: e.target.value })} />)}
                    {/* Params */}
                    <div style={{ borderBottom: '1px solid #F1F5F9' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 14px', background: '#F8FAFC' }}>
                            <div style={{ fontSize: 11, fontWeight: 600, color: '#64748B' }} title="params">Query Parameters</div>
                            <button onClick={onAddParam} style={{ padding: '2px 8px', background: '#EFF6FF', color: '#2563EB', border: '1px solid #BFDBFE', borderRadius: 4, fontSize: 10, fontWeight: 600, cursor: 'pointer' }}>+ Add</button>
                        </div>
                        {Object.keys(params).map((k) => (
                            <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 14px 4px 28px' }}>
                                <input value={k} disabled style={{ width: 120, padding: '4px 6px', border: '1px solid #E2E8F0', borderRadius: 4, fontSize: 11, fontFamily: "'JetBrains Mono',monospace", outline: 'none', background: '#F8FAFC', color: '#94A3B8' }} />
                                <span style={{ color: '#CBD5E1', fontSize: 11 }}>=</span>
                                <input value={params[k]} onChange={(e) => onChange({ params: { ...params, [k]: e.target.value } })} style={{ flex: 1, padding: '4px 6px', border: '1px solid #E2E8F0', borderRadius: 4, fontSize: 11, fontFamily: "'JetBrains Mono',monospace", outline: 'none' }} />
                                <button onClick={() => { const np = { ...params }; delete np[k]; onChange({ params: np }); }} style={{ width: 20, height: 20, border: 'none', background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0.5 }}>
                                    <XIcon size={10} color="#EF4444" />
                                </button>
                            </div>
                        ))}
                    </div>
                    {/* Schema mapper */}
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 14px', background: '#F8FAFC' }}>
                            <div style={{ fontSize: 11, fontWeight: 600, color: '#64748B' }} title="schemaMapper">Schema Mapper <span style={{ fontWeight: 400, color: '#94A3B8' }}>({mapper.length})</span></div>
                            <button onClick={onAddMapper} style={{ padding: '2px 8px', background: '#EFF6FF', color: '#2563EB', border: '1px solid #BFDBFE', borderRadius: 4, fontSize: 10, fontWeight: 600, cursor: 'pointer' }}>+ Add</button>
                        </div>
                        {mapper.map((m, mi) => {
                            const key = Object.keys(m)[0] || '';
                            const val = m[key];
                            const valStr = Array.isArray(val) ? JSON.stringify(val) : String(val || '');
                            return (
                                <div key={mi} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 14px 4px 28px' }}>
                                    <span style={{ fontSize: 11, fontFamily: "'JetBrains Mono',monospace", color: '#94A3B8', minWidth: 100 }}>{key}</span>
                                    <span style={{ color: '#CBD5E1', fontSize: 11 }}>→</span>
                                    <input value={valStr} onChange={(e) => {
                                        let parsed: string | string[] = e.target.value;
                                        try { const j = JSON.parse(e.target.value); if (Array.isArray(j)) parsed = j; } catch { /* keep string */ }
                                        const next = [...mapper]; next[mi] = { [key]: parsed }; onChange({ schemaMapper: next });
                                    }} style={{ flex: 1, padding: '4px 6px', border: '1px solid #E2E8F0', borderRadius: 4, fontSize: 11, fontFamily: "'JetBrains Mono',monospace", outline: 'none' }} />
                                    <button onClick={() => onChange({ schemaMapper: mapper.filter((_, i) => i !== mi) })} style={{ width: 20, height: 20, border: 'none', background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0.5 }}>
                                        <XIcon size={10} color="#EF4444" />
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}

// ─── Schemas tab ─────────────────────────────────────────────────────────────
function SchemasTab({
    draft, update, addSchema, addField, toast, actions,
}: {
    draft: Plugin;
    update: (p: Partial<Plugin>) => void;
    addSchema: () => void;
    addField: (si: number) => void;
    toast: (msg: string, type?: ToastType) => void;
    /** Validate + Save, rendered at the top right of the tab. */
    actions?: React.ReactNode;
}) {
    const schemas: PluginSchema[] = draft.schemas || [];
    const removeSchema = (si: number) => { update({ schemas: schemas.filter((_, i) => i !== si) }); toast('Schema removed'); };
    const removeField = (si: number, key: string) => {
        update({ schemas: schemas.map((s, i) => (i === si ? { ...s, fields: Object.fromEntries(Object.entries(s.fields).filter(([k]) => k !== key)) } : s)) });
    };
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                <div style={sectionLabel}>Schemas</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <button onClick={addSchema} style={{ padding: '6px 14px', background: '#0EA5E9', color: 'white', border: 'none', borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <PlusIcon size={12} color="white" strokeWidth={2.5} /> Add Schema
                    </button>
                    {actions}
                </div>
            </div>
            {schemas.map((sch, si) => (
                <div key={si} style={{ background: 'white', borderRadius: 10, border: '1px solid #E2E8F0', overflow: 'hidden' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', background: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                        <span style={{ fontSize: 13, fontWeight: 600, fontFamily: "'JetBrains Mono',monospace", flex: 1 }}>{sch.key}</span>
                        <span style={{ fontSize: 10, color: '#64748B' }}>{Object.keys(sch.fields || {}).length} fields</span>
                        <button onClick={() => removeSchema(si)} style={{ width: 24, height: 24, border: '1px solid #E2E8F0', borderRadius: 5, background: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <XIcon size={11} color="#EF4444" />
                        </button>
                    </div>
                    <div style={{ padding: '8px 14px' }}>
                        <div style={{ fontSize: 11, color: '#64748B', marginBottom: 8 }}>{sch.description}</div>
                        {Object.keys(sch.fields || {}).map((k) => (
                            <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '3px 0' }}>
                                <span style={{ fontSize: 11, fontFamily: "'JetBrains Mono',monospace", color: '#94A3B8', minWidth: 120 }}>{k}</span>
                                <span style={{ fontSize: 11, fontFamily: "'JetBrains Mono',monospace", color: '#0EA5E9' }}>{sch.fields[k]}</span>
                                <button onClick={() => removeField(si, k)} style={{ marginLeft: 'auto', width: 18, height: 18, border: 'none', background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0.4 }}>
                                    <XIcon size={9} color="#EF4444" />
                                </button>
                            </div>
                        ))}
                        <button onClick={() => addField(si)} style={{ marginTop: 6, padding: '4px 10px', background: '#F1F5F9', color: '#64748B', border: '1px solid #E2E8F0', borderRadius: 4, fontSize: 10, fontWeight: 600, cursor: 'pointer' }}>+ Add Field</button>
                    </div>
                </div>
            ))}
            {schemas.length === 0 && (
                <div style={{ textAlign: 'center', padding: 40, color: '#94A3B8', fontSize: 13 }}>No schemas defined yet</div>
            )}
        </div>
    );
}
