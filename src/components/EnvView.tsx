import { useState } from 'react';
import type { EnvVar, ToastType } from '../types';
import { EditIcon, InfoIcon, PlusIcon, TrashIcon } from './icons';

interface Props {
    vars: EnvVar[];
    setVars: (v: EnvVar[]) => void;
    onSave: () => void;
    toast: (msg: string, type?: ToastType) => void;
}

const GRID = '220px 1fr 80px 72px';

export function EnvView({ vars, setVars, onSave, toast }: Props) {
    const [mode, setMode] = useState<'structured' | 'raw'>('structured');
    const [showAdd, setShowAdd] = useState(false);
    const [newKey, setNewKey] = useState('');
    const [newValue, setNewValue] = useState('');
    const [newSensitive, setNewSensitive] = useState(false);
    const [editingIdx, setEditingIdx] = useState(-1);
    const [editValue, setEditValue] = useState('');
    const [openDoc, setOpenDoc] = useState(-1);

    const addVar = () => {
        if (!newKey) {
            toast('Key is required', 'error');
            return;
        }
        setVars([...vars, { key: newKey, value: newValue, sensitive: newSensitive }]);
        setShowAdd(false);
        toast('Variable added');
    };
    const saveEdit = (idx: number) => {
        setVars(vars.map((v, i) => (i === idx ? { ...v, value: editValue } : v)));
        setEditingIdx(-1);
        toast('Variable updated');
    };
    const del = (idx: number) => {
        const key = vars[idx].key;
        setVars(vars.filter((_, i) => i !== idx));
        toast(`${key} deleted`);
    };
    const onRaw = (text: string) => {
        const parsed = text
            .split('\n')
            .filter((l) => l.includes('='))
            .map((l) => {
                const eq = l.indexOf('=');
                const key = l.substring(0, eq).trim();
                const value = l.substring(eq + 1);
                const existing = vars.find((v) => v.key === key);
                return { key, value, sensitive: existing ? existing.sensitive : false, section: existing?.section };
            });
        setVars(parsed);
    };

    const segBtn = (active: boolean): React.CSSProperties => ({
        padding: '6px 12px', fontSize: 12, fontWeight: 600, border: 'none', borderRadius: 5, cursor: 'pointer',
        transition: 'all 0.15s', background: active ? 'white' : 'transparent', color: active ? '#0F172A' : '#64748B',
    });

    return (
        <>
            <div style={{ padding: '24px 28px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                    <h1 style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em' }}>Environment</h1>
                    <p style={{ color: '#64748B', fontSize: 13, marginTop: 3 }}>{vars.length} variables configured</p>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <div style={{ display: 'flex', background: '#E2E8F0', borderRadius: 7, padding: 2 }}>
                        <button style={segBtn(mode === 'structured')} onClick={() => setMode('structured')}>Structured</button>
                        <button style={segBtn(mode === 'raw')} onClick={() => setMode('raw')}>Raw</button>
                    </div>
                    <button onClick={() => { setShowAdd(true); setNewKey(''); setNewValue(''); setNewSensitive(false); }} style={{ padding: '7px 14px', background: '#0EA5E9', color: 'white', border: 'none', borderRadius: 7, fontSize: 12, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5 }}>
                        <PlusIcon size={13} color="white" strokeWidth={2.5} /> Add
                    </button>
                    <button onClick={onSave} style={{ padding: '7px 14px', background: '#10B981', color: 'white', border: 'none', borderRadius: 7, fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>Save</button>
                </div>
            </div>
            <div style={{ flex: 1, overflowY: 'auto', padding: '16px 28px 24px' }}>
                {mode === 'structured' ? (
                    <>
                        <div style={{ background: 'white', borderRadius: 10, border: '1px solid #E2E8F0', overflow: 'hidden' }}>
                            <div style={{ display: 'grid', gridTemplateColumns: GRID, alignItems: 'center', padding: '0 14px', height: 36, background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', fontSize: 10, fontWeight: 600, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                <div>Key</div><div>Value</div><div>Type</div><div />
                            </div>
                            {vars.map((v, idx) => (
                                <div key={idx} style={{ display: 'grid', gridTemplateColumns: GRID, alignItems: 'center', padding: '8px 14px', borderBottom: '1px solid #F1F5F9' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                                        <span style={{ fontSize: 12, fontWeight: 600, fontFamily: "'JetBrains Mono',monospace", color: '#0F172A' }}>{v.key}</span>
                                        {v.doc && (
                                            <div onClick={() => setOpenDoc(openDoc === idx ? -1 : idx)} style={{ position: 'relative', cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
                                                <InfoIcon size={13} color="#94A3B8" />
                                                {openDoc === idx && (
                                                    <div style={{ position: 'absolute', left: 18, top: -6, zIndex: 50, width: 280, padding: '10px 12px', background: '#0F172A', color: '#E2E8F0', borderRadius: 8, fontSize: 11, fontWeight: 400, lineHeight: 1.5, boxShadow: '0 8px 24px rgba(0,0,0,0.2)', animation: 'fadeIn 0.12s' }}>
                                                        {v.section && <div style={{ fontSize: 9, fontWeight: 600, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>{v.section}</div>}
                                                        {v.doc}
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                    <div>
                                        {editingIdx === idx ? (
                                            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                                                <input type="text" value={editValue} onChange={(e) => setEditValue(e.target.value)} style={{ flex: 1, padding: '5px 8px', border: '1px solid #0EA5E9', borderRadius: 5, fontSize: 12, fontFamily: "'JetBrains Mono',monospace", outline: 'none' }} />
                                                <button onClick={() => saveEdit(idx)} style={{ padding: '4px 10px', background: '#10B981', color: 'white', border: 'none', borderRadius: 5, fontSize: 11, fontWeight: 600, cursor: 'pointer' }}>Save</button>
                                                <button onClick={() => setEditingIdx(-1)} style={{ padding: '4px 10px', background: '#F1F5F9', color: '#64748B', border: '1px solid #E2E8F0', borderRadius: 5, fontSize: 11, fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
                                            </div>
                                        ) : (
                                            <span style={{ fontSize: 12, fontFamily: "'JetBrains Mono',monospace", color: '#64748B' }}>{v.sensitive ? '••••••••••••' : v.value}</span>
                                        )}
                                    </div>
                                    <div>
                                        {v.sensitive ? (
                                            <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 6px', borderRadius: 3, background: '#FEF2F2', color: '#EF4444' }}>secret</span>
                                        ) : (
                                            <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 6px', borderRadius: 3, background: '#F1F5F9', color: '#64748B' }}>plain</span>
                                        )}
                                    </div>
                                    <div style={{ display: 'flex', gap: 3 }}>
                                        <button onClick={() => { setEditingIdx(idx); setEditValue(v.value); }} style={{ width: 26, height: 26, border: '1px solid #E2E8F0', borderRadius: 5, background: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                            <EditIcon size={12} color="#64748B" />
                                        </button>
                                        <button onClick={() => del(idx)} style={{ width: 26, height: 26, border: '1px solid #E2E8F0', borderRadius: 5, background: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                            <TrashIcon size={12} color="#EF4444" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                        {showAdd && (
                            <div style={{ marginTop: 12, background: 'white', borderRadius: 10, border: '1px solid #0EA5E9', padding: 16, animation: 'slideUp 0.2s' }}>
                                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12 }}>Add Variable</div>
                                <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
                                    <div style={{ flex: 1 }}>
                                        <label style={{ fontSize: 11, fontWeight: 600, color: '#64748B', marginBottom: 4, display: 'block' }}>KEY</label>
                                        <input type="text" value={newKey} onChange={(e) => setNewKey(e.target.value)} placeholder="MY_VARIABLE" style={{ width: '100%', padding: '7px 10px', border: '1px solid #E2E8F0', borderRadius: 6, fontSize: 12, fontFamily: "'JetBrains Mono',monospace", outline: 'none' }} />
                                    </div>
                                    <div style={{ flex: 2 }}>
                                        <label style={{ fontSize: 11, fontWeight: 600, color: '#64748B', marginBottom: 4, display: 'block' }}>VALUE</label>
                                        <input type="text" value={newValue} onChange={(e) => setNewValue(e.target.value)} placeholder="value..." style={{ width: '100%', padding: '7px 10px', border: '1px solid #E2E8F0', borderRadius: 6, fontSize: 12, fontFamily: "'JetBrains Mono',monospace", outline: 'none' }} />
                                    </div>
                                    <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 500, color: '#64748B', cursor: 'pointer', whiteSpace: 'nowrap', paddingBottom: 4 }}>
                                        <input type="checkbox" checked={newSensitive} onChange={() => setNewSensitive(!newSensitive)} /> Secret
                                    </label>
                                    <button onClick={addVar} style={{ padding: '7px 14px', background: '#0EA5E9', color: 'white', border: 'none', borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}>Add</button>
                                    <button onClick={() => setShowAdd(false)} style={{ padding: '7px 14px', background: '#F1F5F9', color: '#64748B', border: '1px solid #E2E8F0', borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
                                </div>
                            </div>
                        )}
                    </>
                ) : (
                    <div style={{ background: 'white', borderRadius: 10, border: '1px solid #E2E8F0', overflow: 'hidden' }}>
                        <textarea
                            value={vars.map((v) => `${v.key}=${v.value}`).join('\n')}
                            onChange={(e) => onRaw(e.target.value)}
                            spellCheck={false}
                            style={{ width: '100%', minHeight: 400, padding: 16, border: 'none', fontFamily: "'JetBrains Mono',monospace", fontSize: 13, lineHeight: 1.8, resize: 'vertical', outline: 'none', background: '#1E293B', color: '#E2E8F0' }}
                        />
                    </div>
                )}
            </div>
        </>
    );
}
