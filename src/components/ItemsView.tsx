import { useMemo } from 'react';
import type { Item } from '../types';
import { catBg, catColor, schemaTypeLabel, tierBg, tierColor, tierLabel, trustColor } from '../theme';
import { Avatar } from './Avatar';
import { EyeIcon, TrashIcon } from './icons';

interface Props {
    /** The current page of items (already searched + paginated on the server). */
    items: Item[];
    total: number;
    page: number;
    pageCount: number;
    pageSize: number;
    loading: boolean;
    onPageChange: (n: number) => void;
    itemSearch: string;
    setItemSearch: (v: string) => void;
    categoryFilter: string;
    setCategoryFilter: (v: string) => void;
    trustFilter: string;
    setTrustFilter: (v: string) => void;
    selected: string[];
    onToggleSelect: (id: string) => void;
    onToggleSelectAll: (ids: string[]) => void;
    onDelete: (id: string) => void;
    onDeleteSelected: () => void;
    onOpenDetail: (id: string) => void;
}

const GRID = '36px 40px 1fr 80px 130px 90px 90px 120px 72px';

export function ItemsView(p: Props) {
    const pageItems = p.items;
    const start = (p.page - 1) * p.pageSize;

    // Category options come from the visible page; the active filter is always
    // kept in the list so a server-side selection never vanishes from the menu.
    const categories = useMemo(() => {
        const set = new Set(pageItems.map((i) => i.category));
        if (p.categoryFilter !== 'all') set.add(p.categoryFilter);
        return [...set];
    }, [pageItems, p.categoryFilter]);

    // "Select all" acts on the current page (other pages aren't loaded).
    const allSelected = pageItems.length > 0 && pageItems.every((i) => p.selected.includes(i._id));

    const goToPage = (n: number) => { if (n >= 1 && n <= p.pageCount && n !== p.page && !p.loading) p.onPageChange(n); };

    const pageButtons = (): (number | null)[] => {
        if (p.pageCount <= 7) return Array.from({ length: p.pageCount }, (_, i) => i + 1);
        const out: (number | null)[] = [1];
        const from = Math.max(2, p.page - 1);
        const to = Math.min(p.pageCount - 1, p.page + 1);
        if (from > 2) out.push(null);
        for (let i = from; i <= to; i++) out.push(i);
        if (to < p.pageCount - 1) out.push(null);
        out.push(p.pageCount);
        return out;
    };

    const pagerBtn = (disabled: boolean): React.CSSProperties => ({
        padding: '7px 16px', fontSize: 12, fontWeight: 600, borderRadius: 7, border: '1px solid #E2E8F0',
        background: disabled ? '#F8FAFC' : 'white', color: disabled ? '#CBD5E1' : '#0F172A',
        cursor: disabled ? 'default' : 'pointer',
    });
    const numBtn = (active: boolean): React.CSSProperties => ({
        minWidth: 32, padding: '7px 10px', fontSize: 12, fontWeight: 600, borderRadius: 7,
        border: `1px solid ${active ? '#0EA5E9' : '#E2E8F0'}`,
        background: active ? '#0EA5E9' : 'white', color: active ? 'white' : '#0F172A',
        cursor: active || p.loading ? 'default' : 'pointer',
    });

    const inputStyle: React.CSSProperties = {
        padding: '7px 28px 7px 10px', border: '1px solid #E2E8F0', borderRadius: 7, fontSize: 13,
        background: '#fff', outline: 'none', cursor: 'pointer',
    };

    return (
        <>
            <div style={{ padding: '24px 28px 0', flexShrink: 0 }}>
                <h1 style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em', color: '#0F172A' }}>Saved Items</h1>
                <p style={{ color: '#64748B', fontSize: 13, marginTop: 3 }}>
                    {p.loading ? 'Searching…' : `${p.total.toLocaleString()} item${p.total === 1 ? '' : 's'}`}
                </p>
            </div>
            <div style={{ padding: '14px 28px', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', flexShrink: 0 }}>
                <div style={{ flex: 1, minWidth: 200, position: 'relative' }}>
                    <svg
                        style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
                        width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" strokeWidth="2"
                    >
                        <circle cx="11" cy="11" r="8" />
                        <line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </svg>
                    <input
                        type="text"
                        placeholder="Search items..."
                        value={p.itemSearch}
                        onChange={(e) => p.setItemSearch(e.target.value)}
                        style={{
                            width: '100%', padding: '7px 10px 7px 32px', border: '1px solid #E2E8F0', borderRadius: 7,
                            fontSize: 13, outline: 'none', background: '#fff',
                        }}
                    />
                </div>
                <select value={p.categoryFilter} onChange={(e) => p.setCategoryFilter(e.target.value)} style={inputStyle}>
                    <option value="all">All Categories</option>
                    {categories.map((c) => (
                        <option key={c} value={c}>
                            {c.charAt(0).toUpperCase() + c.slice(1)}
                        </option>
                    ))}
                </select>
                <select value={p.trustFilter} onChange={(e) => p.setTrustFilter(e.target.value)} style={inputStyle}>
                    <option value="all">All Trust Tiers</option>
                    <option value="paid_structured">Paid Structured</option>
                    <option value="free_structured">Free Structured</option>
                    <option value="free_unstructured">Free Unstructured</option>
                </select>
                {p.selected.length > 0 && (
                    <button
                        onClick={p.onDeleteSelected}
                        style={{
                            padding: '7px 14px', background: '#EF4444', color: 'white', border: 'none', borderRadius: 7,
                            fontSize: 12, fontWeight: 600, cursor: 'pointer',
                        }}
                    >
                        Delete {p.selected.length}
                    </button>
                )}
            </div>
            {/* Filters and pager stay put; only the rows scroll. */}
            <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: '0 28px 24px' }}>
                <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', background: 'white', borderRadius: 10, border: '1px solid #E2E8F0', overflow: 'hidden' }}>
                    <div
                        style={{
                            display: 'grid', gridTemplateColumns: GRID, alignItems: 'center', padding: '0 14px', height: 36,
                            background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', fontSize: 10, fontWeight: 600,
                            color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em', flexShrink: 0,
                        }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <input
                                type="checkbox"
                                checked={allSelected}
                                onChange={() => p.onToggleSelectAll(pageItems.map((i) => i._id))}
                                style={{ cursor: 'pointer' }}
                            />
                        </div>
                        <div />
                        <div>Title</div>
                        <div>Type</div>
                        <div>Source</div>
                        <div>Category</div>
                        <div>Trust</div>
                        <div>Query</div>
                        <div />
                    </div>
                    <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
                    {p.loading && pageItems.length === 0 && (
                        <div style={{ textAlign: 'center', padding: 40, color: '#94A3B8', fontSize: 13 }}>Searching…</div>
                    )}
                    {!p.loading && pageItems.length === 0 && (
                        <div style={{ textAlign: 'center', padding: 40, color: '#94A3B8', fontSize: 13 }}>No items found</div>
                    )}
                    {pageItems.map((item) => {
                        const info = item.itemInfo || {};
                        const displayTitle = info.title || info.name || info.display_name || item.searchPhrase || '??';
                        const displayUrl = info.display_url || info.url || info.website_url || '';
                        const imgUrl = info.image_url || info.album_art_url || info.logo_url;
                        const initials = String(info.title || info.name || '??').substring(0, 2).toUpperCase();
                        return (
                            <div
                                key={item._id}
                                onClick={() => p.onOpenDetail(item._id)}
                                style={{
                                    display: 'grid', gridTemplateColumns: GRID, alignItems: 'center', padding: '0 14px',
                                    height: 48, borderBottom: '1px solid #F1F5F9', cursor: 'pointer', transition: 'background 0.12s',
                                }}
                                onMouseEnter={(e) => (e.currentTarget.style.background = '#F8FAFC')}
                                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                            >
                                <div
                                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                                    onClick={(e) => e.stopPropagation()}
                                >
                                    <input
                                        type="checkbox"
                                        checked={p.selected.includes(item._id)}
                                        onChange={() => p.onToggleSelect(item._id)}
                                        style={{ cursor: 'pointer' }}
                                    />
                                </div>
                                <div>
                                    <Avatar imgUrl={imgUrl} initials={initials} />
                                </div>
                                <div style={{ overflow: 'hidden', paddingRight: 8 }}>
                                    <div style={{ fontSize: 13, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                        {displayTitle}
                                    </div>
                                    <div style={{ fontSize: 11, color: '#94A3B8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                        {displayUrl}
                                    </div>
                                </div>
                                <div>
                                    <span style={{ fontSize: 9, fontWeight: 600, padding: '2px 6px', borderRadius: 3, background: '#F0F9FF', color: '#0369A1', whiteSpace: 'nowrap' }}>
                                        {schemaTypeLabel(item.category)}
                                    </span>
                                </div>
                                <div style={{ fontSize: 11, color: '#64748B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {item.sourceName}
                                </div>
                                <div>
                                    <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 7px', borderRadius: 4, background: catBg(item.category), color: catColor(item.category), textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                                        {item.category}
                                    </span>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                    <span style={{ display: 'inline-block', width: 7, height: 7, borderRadius: '50%', background: trustColor(item.trustScore) }} />
                                    <span style={{ fontSize: 12, fontWeight: 600, color: trustColor(item.trustScore) }}>{item.trustScore}</span>
                                    <span style={{ fontSize: 9, fontWeight: 600, padding: '1px 4px', borderRadius: 3, background: tierBg(item.trustTier), color: tierColor(item.trustTier) }}>
                                        {tierLabel(item.trustTier)}
                                    </span>
                                </div>
                                <div style={{ fontSize: 11, color: '#64748B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {item.searchPhrase}
                                </div>
                                <div style={{ display: 'flex', gap: 3 }} onClick={(e) => e.stopPropagation()}>
                                    <button
                                        onClick={() => p.onOpenDetail(item._id)}
                                        style={{ width: 26, height: 26, border: '1px solid #E2E8F0', borderRadius: 5, background: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                                    >
                                        <EyeIcon size={13} color="#64748B" />
                                    </button>
                                    <button
                                        onClick={() => p.onDelete(item._id)}
                                        style={{ width: 26, height: 26, border: '1px solid #E2E8F0', borderRadius: 5, background: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                                    >
                                        <TrashIcon size={13} color="#EF4444" />
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                    </div>
                    {/* Pinned below the rows — always in view, never scrolled to. */}
                    {p.total > 0 && (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '10px 14px', borderTop: '1px solid #E2E8F0', background: '#F8FAFC', flexShrink: 0, flexWrap: 'wrap' }}>
                            <span style={{ fontSize: 11, color: '#94A3B8', fontWeight: 500 }}>
                                {(start + 1).toLocaleString()}–{Math.min(start + p.pageSize, p.total).toLocaleString()} of {p.total.toLocaleString()}
                            </span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                <button onClick={() => goToPage(p.page - 1)} disabled={p.page <= 1 || p.loading} style={pagerBtn(p.page <= 1 || p.loading)}>← Prev</button>
                                {pageButtons().map((n, i) =>
                                    n === null ? (
                                        <span key={`gap${i}`} style={{ padding: '7px 4px', fontSize: 12, color: '#CBD5E1' }}>…</span>
                                    ) : (
                                        <button key={n} onClick={() => goToPage(n)} disabled={n === p.page || p.loading} style={numBtn(n === p.page)}>{n}</button>
                                    ),
                                )}
                                <button onClick={() => goToPage(p.page + 1)} disabled={p.page >= p.pageCount || p.loading} style={pagerBtn(p.page >= p.pageCount || p.loading)}>Next →</button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </>
    );
}
