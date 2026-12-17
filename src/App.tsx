import { useEffect, useMemo, useState } from 'react';
import { api } from './api';
import type { EnvVar, Item, Plugin, SearchResult, ToastType, ViewName } from './types';
import { Sidebar } from './components/Sidebar';
import { Toast } from './components/Toast';
import { ItemsView } from './components/ItemsView';
import { ItemDetail } from './components/ItemDetail';
import { PluginsView } from './components/PluginsView';
import { PluginDetail } from './components/PluginDetail';
import { EnvView } from './components/EnvView';
import { initialSearchState, SearchView, type SearchState } from './components/SearchView';

function defaultPlugin(name: string): Plugin {
    return {
        name,
        displayName: 'New Plugin',
        version: '1.0.0',
        enabled: true,
        auth: { type: 'apiKey', envVar: '' },
        behavior: { type: 'standard' },
        baseUrl: '',
        trustScore: { source: 5, tier: 'free_structured' },
        idProps: [],
        persist: true,
        endpoints: [],
        schemas: [],
        transformerCode: '',
    };
}

export default function App() {
    const [view, setView] = useState<ViewName>('items');
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [itemsBacking, setItemsBacking] = useState('sample');

    const [items, setItems] = useState<Item[]>([]);
    const [plugins, setPlugins] = useState<Plugin[]>([]);
    const [envVars, setEnvVars] = useState<EnvVar[]>([]);

    // Items view state — search + pagination are server-side (same as Run Search).
    const [itemSearch, setItemSearch] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('all');
    const [trustFilter, setTrustFilter] = useState('all');
    const [selectedItems, setSelectedItems] = useState<string[]>([]);
    const [itemDetailId, setItemDetailId] = useState<string | null>(null);
    const [itemsPage, setItemsPage] = useState(1);
    const [itemsTotal, setItemsTotal] = useState(0);
    const [itemsTotalPages, setItemsTotalPages] = useState(0);
    const [itemsLoading, setItemsLoading] = useState(true);
    const ITEMS_PAGE_SIZE = 25;

    // Plugins view state
    const [pluginDetailName, setPluginDetailName] = useState<string | null>(null);
    // A plugin that only exists in the browser: "New Plugin" opens the detail
    // view on this draft, and nothing is sent to the backend until Save.
    const [newPluginDraft, setNewPluginDraft] = useState<Plugin | null>(null);

    // Search
    const [selectedSources, setSelectedSources] = useState<string[]>([]);
    // Held here, not in SearchView, so the query, results and page survive a
    // trip to another view (SearchView unmounts when it is not the active one).
    const [searchState, setSearchState] = useState<SearchState>(initialSearchState);

    const [toast, setToastState] = useState<{ message: string; type: ToastType } | null>(null);

    const showToast = (message: string, type: ToastType = 'success') => {
        setToastState({ message, type });
        window.clearTimeout((showToast as any)._t);
        (showToast as any)._t = window.setTimeout(() => setToastState(null), 2500);
    };

    useEffect(() => {
        (async () => {
            try {
                const [status, pluginsRes, envRes] = await Promise.all([
                    api.status().catch(() => null),
                    api.listPlugins(),
                    api.listEnv(),
                ]);
                if (status) setItemsBacking(status.itemsBacking);
                setPlugins(pluginsRes.plugins);
                setEnvVars(envRes.vars);
                setSelectedSources(pluginsRes.plugins.filter((p) => p.enabled).map((p) => p.name));
            } catch (e) {
                setLoadError((e as Error).message);
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    // Fetch a page of saved items from the server for the current filters.
    const loadItems = async (requestedPage: number): Promise<void> => {
        setItemsLoading(true);
        try {
            const res = await api.listItems({
                search: itemSearch,
                category: categoryFilter,
                trustTier: trustFilter,
                page: requestedPage,
                pageSize: ITEMS_PAGE_SIZE,
            });
            // A page beyond the last (e.g. after deletes) snaps back to the last page.
            if (res.total > 0 && requestedPage > res.totalPages) {
                await loadItems(res.totalPages);
                return;
            }
            setItems(res.items);
            setItemsBacking(res.backing);
            setItemsPage(res.page);
            setItemsTotal(res.total);
            setItemsTotalPages(res.totalPages);
        } catch (e) {
            showToast((e as Error).message, 'error');
        } finally {
            setItemsLoading(false);
        }
    };

    // Re-query page 1 whenever the search box or filters change (debounced so
    // typing doesn't fire a request per keystroke). Also runs the initial load.
    useEffect(() => {
        const t = window.setTimeout(() => { void loadItems(1); }, 250);
        return () => window.clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [itemSearch, categoryFilter, trustFilter]);

    // ── Items handlers ──
    const deleteItem = async (id: string) => {
        try {
            await api.deleteItem(id);
            setSelectedItems((prev) => prev.filter((x) => x !== id));
            await loadItems(itemsPage);
            showToast('Item deleted');
        } catch (e) {
            showToast((e as Error).message, 'error');
        }
    };
    const deleteSelected = async () => {
        const ids = selectedItems;
        try {
            await api.bulkDeleteItems(ids);
            setSelectedItems([]);
            await loadItems(itemsPage);
            showToast(`${ids.length} items deleted`);
        } catch (e) {
            showToast((e as Error).message, 'error');
        }
    };
    const deleteDetailItem = async () => {
        if (!itemDetailId) return;
        const id = itemDetailId;
        setItemDetailId(null);
        await deleteItem(id);
    };

    // ── Plugins handlers ──
    const persistPlugin = async (draft: Plugin) => {
        // First save of a draft creates the plugin; every later save updates it.
        if (newPluginDraft) {
            const created = await api.createPlugin(draft);
            setPlugins((prev) => [...prev, created]);
            setNewPluginDraft(null);
            setPluginDetailName(created.name);
            return;
        }
        const key = pluginDetailName || draft.name;
        const saved = await api.savePlugin(key, draft);
        setPlugins((prev) => prev.map((p) => (p.name === key ? saved : p)));
    };
    const togglePluginEnabled = async (name: string) => {
        const target = plugins.find((p) => p.name === name);
        if (!target) return;
        const next = { ...target, enabled: !target.enabled };
        try {
            const saved = await api.savePlugin(name, next);
            setPlugins((prev) => prev.map((p) => (p.name === name ? saved : p)));
            showToast(saved.enabled ? `${saved.displayName} enabled` : `${saved.displayName} disabled`);
        } catch (e) {
            showToast((e as Error).message, 'error');
        }
    };
    const createPlugin = () => {
        setPluginDetailName(null);
        setNewPluginDraft(defaultPlugin(''));
    };
    const deletePlugin = async () => {
        if (!pluginDetailName) return;
        const name = pluginDetailName;
        try {
            await api.deletePlugin(name);
            const removed = plugins.find((p) => p.name === name);
            setPlugins((prev) => prev.filter((p) => p.name !== name));
            setSelectedSources((prev) => prev.filter((n) => n !== name));
            setPluginDetailName(null);
            showToast(`${removed?.displayName || name} deleted`);
        } catch (e) {
            showToast((e as Error).message, 'error');
        }
    };

    // ── Env handlers ──
    const saveEnv = async () => {
        try {
            const { vars } = await api.saveEnv(envVars);
            setEnvVars(vars);
            showToast('Environment saved');
        } catch (e) {
            showToast((e as Error).message, 'error');
        }
    };

    // ── Search handlers ──
    const saveResult = async (r: SearchResult) => {
        try {
            const created = await api.createItem({
                category: r.category, sourceName: r.sourceName, sourceUrl: r.sourceUrl,
                sourceEndpoint: r.sourceEndpoint, searchPhrase: r.searchPhrase, trustScore: r.trustScore,
                trustTier: r.trustTier, itemInfo: r.itemInfo,
                id: JSON.stringify({ title: r.itemInfo?.title }),
            });
            void created;
            // Refresh the saved-items page so the new item shows next visit.
            void loadItems(itemsPage);
            showToast('Item saved');
        } catch (e) {
            showToast((e as Error).message, 'error');
        }
    };

    const detailItem = useMemo(() => items.find((i) => i._id === itemDetailId) || null, [items, itemDetailId]);
    const activePlugin = useMemo(() => plugins.find((p) => p.name === pluginDetailName) || null, [plugins, pluginDetailName]);

    return (
        <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
            <Sidebar
                active={view}
                onNavigate={(v) => setView(v)}
                itemsBacking={itemsBacking}
            />
            <main style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: '#F1F5F9' }}>
                {loading && <CenterMsg text="Loading portal…" />}
                {!loading && loadError && <CenterMsg text={`Could not reach the admin API: ${loadError}`} error />}

                {!loading && !loadError && view === 'items' && !itemDetailId && (
                    <ItemsView
                        items={items}
                        total={itemsTotal}
                        page={itemsPage}
                        pageCount={itemsTotalPages}
                        pageSize={ITEMS_PAGE_SIZE}
                        loading={itemsLoading}
                        onPageChange={(n) => void loadItems(n)}
                        itemSearch={itemSearch}
                        setItemSearch={setItemSearch}
                        categoryFilter={categoryFilter}
                        setCategoryFilter={setCategoryFilter}
                        trustFilter={trustFilter}
                        setTrustFilter={setTrustFilter}
                        selected={selectedItems}
                        onToggleSelect={(id) => setSelectedItems((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))}
                        onToggleSelectAll={(ids) => setSelectedItems((prev) => (ids.every((id) => prev.includes(id)) ? prev.filter((x) => !ids.includes(x)) : Array.from(new Set([...prev, ...ids]))))}
                        onDelete={deleteItem}
                        onDeleteSelected={deleteSelected}
                        onOpenDetail={(id) => setItemDetailId(id)}
                    />
                )}
                {!loading && !loadError && view === 'items' && itemDetailId && detailItem && (
                    <ItemDetail item={detailItem} onBack={() => setItemDetailId(null)} onDelete={deleteDetailItem} />
                )}

                {!loading && !loadError && view === 'plugins' && !pluginDetailName && !newPluginDraft && (
                    <PluginsView plugins={plugins} onOpen={(n) => setPluginDetailName(n)} onToggleEnabled={togglePluginEnabled} onCreate={createPlugin} />
                )}
                {!loading && !loadError && view === 'plugins' && newPluginDraft && (
                    <PluginDetail
                        key="__new_plugin__"
                        plugin={newPluginDraft}
                        isNew
                        onPersist={persistPlugin}
                        onDelete={() => setNewPluginDraft(null)}
                        onBack={() => setNewPluginDraft(null)}
                        toast={showToast}
                    />
                )}
                {!loading && !loadError && view === 'plugins' && pluginDetailName && activePlugin && (
                    <PluginDetail
                        key={pluginDetailName}
                        plugin={activePlugin}
                        onPersist={persistPlugin}
                        onDelete={deletePlugin}
                        onBack={() => setPluginDetailName(null)}
                        toast={showToast}
                    />
                )}

                {!loading && !loadError && view === 'env' && (
                    <EnvView vars={envVars} setVars={setEnvVars} onSave={saveEnv} toast={showToast} />
                )}

                {!loading && !loadError && view === 'search' && (
                    <SearchView plugins={plugins} selectedSources={selectedSources} setSelectedSources={setSelectedSources} onSaveResult={saveResult} toast={showToast} state={searchState} setState={setSearchState} />
                )}
            </main>
            {toast && <Toast message={toast.message} type={toast.type} />}
        </div>
    );
}

function CenterMsg({ text, error }: { text: string; error?: boolean }) {
    return (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: error ? '#EF4444' : '#64748B', fontSize: 14, padding: 24, textAlign: 'center' }}>
            {text}
        </div>
    );
}
