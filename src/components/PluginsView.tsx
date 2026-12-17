import type { Plugin } from '../types';
import { tierBg, tierColor, tierLabel, trustBg, trustColor } from '../theme';
import { ChevronRight, PlusIcon } from './icons';

interface Props {
    plugins: Plugin[];
    onOpen: (name: string) => void;
    onToggleEnabled: (name: string) => void;
    onCreate: () => void;
}

export function PluginsView({ plugins, onOpen, onToggleEnabled, onCreate }: Props) {
    return (
        <>
            <div style={{ padding: '24px 28px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                    <h1 style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em' }}>Plugins</h1>
                    <p style={{ color: '#64748B', fontSize: 13, marginTop: 3 }}>{plugins.length} integrations configured</p>
                </div>
                <button onClick={onCreate} style={{ padding: '8px 16px', background: '#0EA5E9', color: 'white', border: 'none', borderRadius: 7, fontSize: 13, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <PlusIcon size={14} color="white" strokeWidth={2.5} /> New Plugin
                </button>
            </div>
            <div style={{ flex: 1, overflowY: 'auto', padding: '16px 28px 24px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                {plugins.map((pl) => {
                    const source = pl.trustScore?.source || 0;
                    const tier = String(pl.trustScore?.tier || '');
                    return (
                        <div
                            key={pl.name}
                            onClick={() => onOpen(pl.name)}
                            style={{ background: 'white', borderRadius: 10, border: '1px solid #E2E8F0', padding: '14px 18px', display: 'flex', alignItems: 'center', gap: 14, cursor: 'pointer', transition: 'all 0.12s' }}
                            onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#0EA5E9'; e.currentTarget.style.boxShadow = '0 2px 8px rgba(14,165,233,0.08)'; }}
                            onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#E2E8F0'; e.currentTarget.style.boxShadow = 'none'; }}
                        >
                            <div style={{ width: 38, height: 38, borderRadius: 8, background: `linear-gradient(135deg, ${trustBg(source)}, #F8FAFC)`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 14, color: trustColor(source) }}>
                                {source}
                            </div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <span style={{ fontSize: 14, fontWeight: 600 }}>{pl.displayName}</span>
                                    <span style={{ fontSize: 10, color: '#94A3B8', fontFamily: "'JetBrains Mono',monospace" }}>v{pl.version}</span>
                                    <span style={{ fontSize: 9, fontWeight: 600, padding: '2px 6px', borderRadius: 3, background: tierBg(tier), color: tierColor(tier) }}>{tierLabel(tier)}</span>
                                </div>
                                <div style={{ fontSize: 11, color: '#94A3B8', marginTop: 2, fontFamily: "'JetBrains Mono',monospace" }}>{pl.baseUrl}</div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 11, color: '#64748B' }}>
                                <span>{pl.endpoints?.length || 0} endpoints</span>
                                <span style={{ fontFamily: "'JetBrains Mono',monospace" }}>{pl.name}</span>
                            </div>
                            <div onClick={(e) => e.stopPropagation()} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <button onClick={() => onToggleEnabled(pl.name)} style={{ width: 36, height: 20, borderRadius: 10, border: 'none', cursor: 'pointer', position: 'relative', transition: 'background 0.2s', background: pl.enabled ? '#0EA5E9' : '#CBD5E1' }}>
                                    <div style={{ width: 16, height: 16, borderRadius: '50%', background: 'white', position: 'absolute', top: 2, transition: 'left 0.2s', left: pl.enabled ? 18 : 2, boxShadow: '0 1px 3px rgba(0,0,0,0.15)' }} />
                                </button>
                            </div>
                            <ChevronRight size={16} color="#CBD5E1" />
                        </div>
                    );
                })}
            </div>
        </>
    );
}
