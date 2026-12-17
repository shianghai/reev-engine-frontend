import type { ViewName } from '../types';
import { GridIcon, StarIcon, CodeIcon, SearchIcon } from './icons';

interface Props {
    active: ViewName;
    onNavigate: (v: ViewName) => void;
    itemsBacking: string;
}

export function Sidebar({ active, onNavigate, itemsBacking }: Props) {
    const navBg = (v: ViewName) => (active === v ? 'rgba(14,165,233,0.1)' : 'transparent');
    const navColor = (v: ViewName) => (active === v ? '#0EA5E9' : '#94A3B8');
    const navWeight = (v: ViewName) => (active === v ? 600 : 400);
    const badgeBg = (v: ViewName) => (active === v ? 'rgba(14,165,233,0.2)' : 'rgba(148,163,184,0.15)');
    const badgeColor = (v: ViewName) => (active === v ? '#0EA5E9' : '#64748B');

    const NavButton = ({
        view, icon, label, badge,
    }: {
        view: ViewName;
        icon: React.ReactNode;
        label: string;
        badge?: number;
    }) => (
        <button
            onClick={() => onNavigate(view)}
            style={{
                display: 'flex', alignItems: 'center', gap: 9, width: '100%', padding: '9px 12px',
                border: 'none', borderRadius: 7, cursor: 'pointer', fontSize: 13, transition: 'all 0.15s',
                background: navBg(view), color: navColor(view), fontWeight: navWeight(view),
            }}
            onMouseEnter={(e) => {
                if (active !== view) e.currentTarget.style.background = 'rgba(14,165,233,0.08)';
            }}
            onMouseLeave={(e) => {
                e.currentTarget.style.background = navBg(view);
            }}
        >
            {icon}
            {label}
            {badge !== undefined && (
                <span
                    style={{
                        marginLeft: 'auto', fontSize: 11, background: badgeBg(view), color: badgeColor(view),
                        padding: '1px 7px', borderRadius: 10, fontWeight: 500,
                    }}
                >
                    {badge}
                </span>
            )}
        </button>
    );

    return (
        <nav style={{ width: 232, background: '#0F172A', display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
            <div style={{ padding: '20px 18px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div
                        style={{
                            width: 30, height: 30, background: 'linear-gradient(135deg, #0EA5E9, #06B6D4)',
                            borderRadius: 7, display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}
                    >
                        <SearchIcon size={16} color="white" strokeWidth={2.5} />
                    </div>
                    <div>
                        <div style={{ color: '#F1F5F9', fontWeight: 600, fontSize: 14, letterSpacing: '-0.01em' }}>Search Aggregator Engine</div>
                        <div style={{ color: '#475569', fontSize: 10, fontWeight: 500 }}>Admin Portal</div>
                    </div>
                </div>
            </div>
            <div style={{ padding: '10px 8px', flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
                <NavButton view="items" icon={<GridIcon size={16} />} label="Saved Items" />
                <NavButton view="plugins" icon={<StarIcon size={16} />} label="Plugins" />
                <NavButton view="env" icon={<CodeIcon size={16} />} label="Environment" />
                <NavButton view="search" icon={<SearchIcon size={16} />} label="Run Search" />
            </div>
            <div style={{ padding: '14px 18px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                <div style={{ color: '#475569', fontSize: 10, fontWeight: 500 }}>
                    v1.0.0 · {itemsBacking === 'mongo' ? 'Connected' : 'Offline (sample)'}
                </div>
            </div>
        </nav>
    );
}
