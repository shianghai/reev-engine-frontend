import type { Plugin, SearchResult, ToastType } from '../types';
import { api } from '../api';
import { catBg, catColor, trustColor } from '../theme';
import { ChevronRight, SearchIcon } from './icons';
import { ItemDetail } from './ItemDetail';

const PAGE_SIZE = 20;

/** What to re-fetch when paging — the executed run, not the current inputs. */
interface RunConfig {
    mode: 'single' | 'batch';
    single: string;
    queries: string[];
    sources: string[];
    save: boolean;
    /**
     * Identifies this executed search. Minted once when Search is clicked and
     * reused for every page, so the engine paginates against a stable snapshot
     * even when results are not persisted.
     */
    searchId: string;
}

/** Unique id for a search run; `crypto.randomUUID` with a timestamp fallback. */
const newSearchId = (): string =>
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;

/**
 * The whole search screen's state. It lives in `App` so that navigating to
 * another view and back keeps the query, results and page position — including
 * a search that was still running when the user left.
 */
export interface SearchState {
    mode: 'single' | 'batch';
    query: string;
    batchText: string;
    results: SearchResult[];
    loading: boolean;
    saveResults: boolean;
    /** Index of the result whose detail page is open, -1 for the search form. */
    detailIdx: number;
    /** 1-based page number reported by the engine. */
    page: number;
    total: number;
    totalPages: number;
    lastRun: RunConfig | null;
}

export const initialSearchState: SearchState = {
    mode: 'single', query: '', batchText: '', results: [], loading: false, saveResults: false,
    detailIdx: -1, page: 1, total: 0, totalPages: 0, lastRun: null,
};

interface Props {
    plugins: Plugin[];
    selectedSources: string[];
    setSelectedSources: (s: string[]) => void;
    onSaveResult: (r: SearchResult) => void;
    toast: (msg: string, type?: ToastType) => void;
    state: SearchState;
    setState: React.Dispatch<React.SetStateAction<SearchState>>;
}

export function SearchView({
    plugins, selectedSources, setSelectedSources, onSaveResult, toast, state, setState,
}: Props) {
    const { mode, query, batchText, results, loading, saveResults, detailIdx, page, total, totalPages, lastRun } = state;
    const patch = (p: Partial<SearchState>) => setState((prev) => ({ ...prev, ...p }));

    // A plugin with `persist: false` must never have its data written, so when
    // saving is on it is not offered as a source at all.
    const persistable = plugins.filter((p) => p.persist);
    const visibleSources = saveResults ? persistable : plugins;
    const canPersist = (sourceName: string) =>
        persistable.some((p) => p.name === sourceName || p.displayName === sourceName);

    const toggleSaveResults = () => {
        const next = !saveResults;
        patch({ saveResults: next });
        if (!next) return;
        // Drop any already-selected source that does not allow persistence.
        const dropped = selectedSources.filter((n) => !canPersist(n));
        if (dropped.length) {
            setSelectedSources(selectedSources.filter((n) => canPersist(n)));
            toast(`${dropped.length} source(s) deselected — persistence disabled`);
        }
    };

    // Fetch a single page for an already-decided run configuration. The state
    // setter belongs to `App`, so a run that finishes after the user navigates
    // away still lands and is there when they come back.
    const fetchPage = async (p: number, cfg: RunConfig) => {
        patch({ loading: true, detailIdx: -1 });
        try {
            const resp =
                cfg.mode === 'batch'
                    ? await api.bulkSearch(cfg.queries, cfg.sources, cfg.save, p, PAGE_SIZE, cfg.searchId)
                    : await api.search(cfg.single, cfg.sources, cfg.save, p, PAGE_SIZE, cfg.searchId);
            patch({
                results: resp.results, page: resp.page, total: resp.total,
                totalPages: resp.totalPages, loading: false,
            });
            if (p === 1) toast(`${resp.total} result(s) found${cfg.save ? ' and saved' : ''}`);
        } catch (e) {
            patch({ loading: false });
            toast((e as Error).message, 'error');
        }
    };

    // A fresh search always starts at page 1 and records the run config.
    const run = async () => {
        const raw = mode === 'batch' ? batchText : query;
        if (!raw.trim()) {
            toast('Enter a search query', 'error');
            return;
        }
        if (selectedSources.length === 0) {
            toast('Select at least one source', 'error');
            return;
        }
        const cfg: RunConfig = {
            mode,
            single: raw.trim(),
            queries: raw.split('\n').map((q) => q.trim()).filter(Boolean),
            sources: selectedSources,
            save: saveResults,
            // A fresh id per Search click; every page of this run reuses it.
            searchId: newSearchId(),
        };
        patch({ lastRun: cfg, results: [] });
        await fetchPage(1, cfg);
    };

    // The engine's `totalPages` is not always trustworthy, so fall back to
    // deriving it from `total`, and never report fewer pages than we have seen.
    const pageCount = Math.max(totalPages || Math.ceil(total / PAGE_SIZE) || 1, page, 1);
    // A full page of results means there is probably another one behind it,
    // even when the engine under-reports the total.
    const maybeMore = results.length >= PAGE_SIZE;
    const canPrev = !loading && page > 1;
    const canNext = !loading && (page < pageCount || maybeMore);

    const goToPage = (p: number) => {
        if (!lastRun || loading || p < 1 || p === page) return;
        void fetchPage(p, lastRun);
    };

    /** Page numbers to render, with `null` marking an elided gap. */
    const pageButtons = (): (number | null)[] => {
        const last = Math.max(pageCount, maybeMore ? page + 1 : page);
        if (last <= 7) return Array.from({ length: last }, (_, i) => i + 1);
        const out: (number | null)[] = [1];
        const from = Math.max(2, page - 1);
        const to = Math.min(last - 1, page + 1);
        if (from > 2) out.push(null);
        for (let i = from; i <= to; i++) out.push(i);
        if (to < last - 1) out.push(null);
        out.push(last);
        return out;
    };

    const clearResults = () =>
        patch({ results: [], lastRun: null, page: 1, total: 0, totalPages: 0, detailIdx: -1 });

    const toggleSource = (name: string, enabled: boolean) => {
        if (!enabled) return;
        setSelectedSources(
            selectedSources.includes(name) ? selectedSources.filter((n) => n !== name) : [...selectedSources, name],
        );
    };

    const segBtn = (active: boolean): React.CSSProperties => ({
        padding: '6px 14px', fontSize: 12, fontWeight: 600, border: 'none', borderRadius: 5, cursor: 'pointer',
        transition: 'all 0.15s', background: active ? 'white' : 'transparent', color: active ? '#0F172A' : '#64748B',
    });

    const pagerBtn = (disabled: boolean): React.CSSProperties => ({
        padding: '7px 16px', fontSize: 12, fontWeight: 600, borderRadius: 7, border: '1px solid #E2E8F0',
        background: disabled ? '#F8FAFC' : 'white', color: disabled ? '#CBD5E1' : '#0F172A',
        cursor: disabled ? 'default' : 'pointer',
    });

    const numBtn = (active: boolean): React.CSSProperties => ({
        minWidth: 32, padding: '7px 10px', fontSize: 12, fontWeight: 600, borderRadius: 7,
        border: `1px solid ${active ? '#0EA5E9' : '#E2E8F0'}`,
        background: active ? '#0EA5E9' : 'white', color: active ? 'white' : '#0F172A',
        cursor: active || loading ? 'default' : 'pointer',
    });

    // Manual saves obey the plugin's persist flag, in the list and the detail page.
    const saveItemBtn = (r: SearchResult, afterSave?: () => void) => {
        const base: React.CSSProperties = {
            padding: '6px 12px', borderRadius: 6, fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap',
        };
        return canPersist(r.sourceName) ? (
            <button onClick={(e) => { e.stopPropagation(); onSaveResult(r); afterSave?.(); }} style={{ ...base, background: '#ECFDF5', color: '#059669', border: '1px solid #A7F3D0', cursor: 'pointer' }}>Save Item</button>
        ) : (
            <span title={`${r.sourceName} has persistence disabled`} style={{ ...base, background: '#F8FAFC', color: '#94A3B8', border: '1px solid #E2E8F0' }}>Not savable</span>
        );
    };

    // Detail page for a single result — reuses the stored-item detail layout.
    const detail = detailIdx >= 0 ? results[detailIdx] : null;
    if (detail) {
        // Saving from the detail page returns to the list, so the "not saved"
        // panel can never linger on a result that was just stored.
        return (
            <ItemDetail
                item={detail}
                onBack={() => patch({ detailIdx: -1 })}
                actions={saveItemBtn(detail, () => patch({ detailIdx: -1 }))}
            />
        );
    }

    return (
        <>
            <div style={{ padding: '24px 28px 0', flexShrink: 0 }}>
                <h1 style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em' }}>Run Search</h1>
                <p style={{ color: '#64748B', fontSize: 13, marginTop: 3 }}>Trigger searches across integrated plugins</p>
            </div>
            {/* The search form and the pager stay put; only the result list
                scrolls, so both are visible at once. */}
            <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: '16px 28px 24px', overflow: 'hidden' }}>
                <div style={{ background: 'white', borderRadius: 10, border: '1px solid #E2E8F0', padding: 20, flexShrink: 0 }}>
                    <div style={{ display: 'flex', gap: 12, marginBottom: 16, alignItems: 'center', flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', background: '#E2E8F0', borderRadius: 7, padding: 2 }}>
                            <button style={segBtn(mode === 'single')} onClick={() => patch({ mode: 'single' })}>Single</button>
                            <button style={segBtn(mode === 'batch')} onClick={() => patch({ mode: 'batch' })}>Batch</button>
                        </div>
                        <div style={{ flex: 1 }} />
                        {/* Save toggle — flipping it on narrows the source list to
                            plugins that allow persistence. */}
                        <div
                            onClick={toggleSaveResults}
                            style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', userSelect: 'none' }}
                        >
                            <div style={{ width: 38, height: 20, borderRadius: 10, position: 'relative', transition: 'background 0.2s', background: saveResults ? '#10B981' : '#CBD5E1', flexShrink: 0 }}>
                                <div style={{ width: 16, height: 16, borderRadius: '50%', background: 'white', position: 'absolute', top: 2, transition: 'left 0.2s', left: saveResults ? 20 : 2, boxShadow: '0 1px 3px rgba(0,0,0,0.15)' }} />
                            </div>
                            <div>
                                <div style={{ fontSize: 12, fontWeight: 600, color: saveResults ? '#059669' : '#64748B' }}>
                                    {saveResults ? 'Results will be saved' : 'Results not saved'}
                                </div>
                                <div style={{ fontSize: 10, color: '#94A3B8' }}>
                                    {saveResults
                                        ? `${persistable.length} of ${plugins.length} sources allow persistence`
                                        : 'Preview only — nothing is written'}
                                </div>
                            </div>
                        </div>
                    </div>
                    {mode === 'single' ? (
                        <div style={{ position: 'relative' }}>
                            <svg style={{ position: 'absolute', left: 12, top: 12, pointerEvents: 'none' }} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" strokeWidth="2">
                                <circle cx="11" cy="11" r="8" />
                                <line x1="21" y1="21" x2="16.65" y2="16.65" />
                            </svg>
                            <input type="text" value={query} onChange={(e) => patch({ query: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && run()} placeholder="Enter search query..." style={{ width: '100%', padding: '10px 14px 10px 36px', border: '1px solid #E2E8F0', borderRadius: 8, fontSize: 14, outline: 'none' }} />
                        </div>
                    ) : (
                        <textarea value={batchText} onChange={(e) => patch({ batchText: e.target.value })} spellCheck={false} placeholder="Enter one search query per line..." style={{ width: '100%', minHeight: 100, padding: '10px 14px', border: '1px solid #E2E8F0', borderRadius: 8, fontSize: 13, outline: 'none', resize: 'vertical', lineHeight: 1.6 }} />
                    )}
                    <div style={{ marginTop: 14 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                            <div style={{ fontSize: 12, fontWeight: 600, color: '#64748B' }}>SOURCES</div>
                            {saveResults && (
                                <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 4, background: '#ECFDF5', color: '#059669' }}>
                                    Persist-enabled only
                                </span>
                            )}
                        </div>
                        {/* Capped so a long plugin list cannot push the results
                            and pager out of view. */}
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', maxHeight: 104, overflowY: 'auto' }}>
                            {visibleSources.map((src) => {
                                const sel = selectedSources.includes(src.name);
                                return (
                                    <button
                                        key={src.name}
                                        onClick={() => toggleSource(src.name, src.enabled)}
                                        style={{
                                            padding: '6px 14px', borderRadius: 6, fontSize: 12, fontWeight: 500, cursor: 'pointer',
                                            transition: 'all 0.15s', border: `1px solid ${sel ? '#0EA5E9' : '#E2E8F0'}`,
                                            background: sel ? '#F0F9FF' : 'white', color: sel ? '#0EA5E9' : '#64748B',
                                            opacity: src.enabled ? 1 : 0.4,
                                        }}
                                    >
                                        {src.displayName}
                                    </button>
                                );
                            })}
                            {visibleSources.length === 0 && (
                                <span style={{ fontSize: 12, color: '#94A3B8' }}>
                                    No plugin has persistence enabled — turn saving off to search without storing results.
                                </span>
                            )}
                        </div>
                    </div>
                    <div style={{ marginTop: 16, display: 'flex', gap: 8 }}>
                        <button onClick={run} style={{ padding: '9px 20px', background: '#0EA5E9', color: 'white', border: 'none', borderRadius: 7, fontSize: 13, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
                            {loading ? (
                                <>
                                    <div style={{ width: 14, height: 14, border: '2px solid rgba(255,255,255,0.3)', borderTopColor: 'white', borderRadius: '50%', animation: 'spin 0.6s linear infinite' }} />
                                    Searching...
                                </>
                            ) : (
                                <>
                                    <SearchIcon size={14} color="white" strokeWidth={2.5} />
                                    Search
                                </>
                            )}
                        </button>
                        {lastRun && (
                            <button onClick={clearResults} style={{ padding: '9px 16px', background: '#F1F5F9', color: '#64748B', border: '1px solid #E2E8F0', borderRadius: 7, fontSize: 13, fontWeight: 500, cursor: 'pointer' }}>Clear results</button>
                        )}
                    </div>
                </div>
                {/* Shown for the whole run, not just non-empty pages — so an empty
                    page keeps the pager and the user can page back. */}
                {lastRun && (
                    <div style={{ marginTop: 14, flex: 1, minHeight: 160, display: 'flex', flexDirection: 'column' }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: '#64748B', marginBottom: 8, flexShrink: 0 }}>
                            {total.toLocaleString()} result{total === 1 ? '' : 's'} found
                            <span style={{ fontWeight: 400, color: '#94A3B8' }}> · page {page} of {pageCount}</span>
                        </div>
                        {/* The current page stays on screen while the next one
                            loads; a spinner overlays it until the fetch lands. */}
                        <div style={{ flex: 1, minHeight: 0, position: 'relative', display: 'flex', flexDirection: 'column' }}>
                        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, paddingRight: 4 }}>
                            {!loading && results.length === 0 && (
                                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, padding: 32, textAlign: 'center', color: '#94A3B8' }}>
                                    {
                                        page === 1 ? (
                                            <div style={{ fontSize: 13, fontWeight: 600 }}>No results found for this search</div>
                                        ) : (
                                            <div style={{ fontSize: 13, fontWeight: 600 }}>No results</div>
                                        )
                                    }
                                    <div style={{ fontSize: 12 }}>Use the controls below to go back to a page with results.</div>
                                </div>
                            )}
                            {results.map((r, idx) => (
                                <div
                                    key={idx}
                                    onClick={() => patch({ detailIdx: idx })}
                                    title="View details"
                                    style={{ background: 'white', borderRadius: 8, border: '1px solid #E2E8F0', padding: '14px 16px', display: 'flex', alignItems: 'flex-start', gap: 12, animation: 'slideUp 0.25s', cursor: 'pointer' }}
                                >
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 2 }}>{r.itemInfo?.title}</div>
                                        <div style={{ fontSize: 11, color: '#64748B', marginBottom: 4 }}>{r.itemInfo?.description}</div>
                                        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                                            <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 6px', borderRadius: 3, background: catBg(r.category), color: catColor(r.category), textTransform: 'uppercase' }}>{r.category}</span>
                                            <span style={{ fontSize: 10, color: '#94A3B8' }}>{r.sourceName}</span>
                                            <span style={{ fontSize: 10, color: '#94A3B8' }}>·</span>
                                            <span style={{ display: 'inline-block', width: 6, height: 6, borderRadius: '50%', background: trustColor(r.trustScore) }} />
                                            <span style={{ fontSize: 10, fontWeight: 600, color: trustColor(r.trustScore) }}>{r.trustScore}</span>
                                            <span style={{ fontSize: 10, color: '#94A3B8' }}>·</span>
                                            <span style={{ fontSize: 10, color: '#94A3B8' }}>{r.searchPhrase}</span>
                                        </div>
                                    </div>
                                    {saveItemBtn(r)}
                                    <ChevronRight size={14} color="#CBD5E1" style={{ marginTop: 6, flexShrink: 0 }} />
                                </div>
                            ))}
                        </div>
                        {loading && (
                            <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, background: 'rgba(248,250,252,0.72)', backdropFilter: 'blur(1px)', zIndex: 2 }}>
                                <div style={{ width: 28, height: 28, border: '3px solid #E2E8F0', borderTopColor: '#0EA5E9', borderRadius: '50%', animation: 'spin 0.6s linear infinite' }} />
                                <div style={{ fontSize: 12, fontWeight: 600, color: '#64748B' }}>Loading results…</div>
                            </div>
                        )}
                        </div>
                        {/* Pinned below the list — always in view, never scrolled to. */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, paddingTop: 12, marginTop: 4, borderTop: '1px solid #E2E8F0', flexWrap: 'wrap', flexShrink: 0 }}>
                            <button onClick={() => goToPage(page - 1)} disabled={!canPrev} style={pagerBtn(!canPrev)}>← Prev</button>
                            {pageButtons().map((p, i) =>
                                p === null ? (
                                    <span key={`gap${i}`} style={{ padding: '7px 4px', fontSize: 12, color: '#CBD5E1' }}>…</span>
                                ) : (
                                    <button
                                        key={p}
                                        onClick={() => goToPage(p)}
                                        disabled={loading || p === page}
                                        style={numBtn(p === page)}
                                    >
                                        {p}
                                    </button>
                                ),
                            )}
                            <button onClick={() => goToPage(page + 1)} disabled={!canNext} style={pagerBtn(!canNext)}>Next →</button>
                        </div>
                    </div>
                )}
            </div>
        </>
    );
}
