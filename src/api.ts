import type { CategoryCatalog, EnvVar, Item, Plugin, SearchResult } from './types';

export interface PagedSearch {
    results: SearchResult[];
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
}

export interface PagedItems {
    items: Item[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
    backing: string;
}

async function req<T>(url: string, opts?: RequestInit): Promise<T> {
    const res = await fetch(url, {
        headers: { 'Content-Type': 'application/json' },
        ...opts,
    });
    if (!res.ok) {
        let msg = `Request failed (${res.status})`;
        try {
            const body = await res.json();
            if (body?.error) msg = body.error;
        } catch {
            /* ignore */
        }
        throw new Error(msg);
    }
    if (res.status === 204) return undefined as T;
    return res.json() as Promise<T>;
}

export const api = {
    status: () => req<{ itemsBacking: string; engineUrl: string; pluginsDir: string; envFile: string }>('/api/admin/status'),

    // Items — server-side search + pagination (1-based `page`).
    listItems: (
        params: { search?: string; category?: string; trustTier?: string; page?: number; pageSize?: number } = {},
    ) => {
        const q = new URLSearchParams(
            Object.entries(params)
                .filter(([, v]) => v !== undefined && v !== '' && v !== 'all')
                .map(([k, v]) => [k, String(v)]),
        ).toString();
        return req<PagedItems>(`/api/admin/items${q ? `?${q}` : ''}`);
    },
    deleteItem: (id: string) => req<{ deleted: boolean }>(`/api/admin/items/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    bulkDeleteItems: (ids: string[]) =>
        req<{ deleted: number }>('/api/admin/items/bulk-delete', { method: 'POST', body: JSON.stringify({ ids }) }),
    createItem: (item: Partial<Item>) => req<Item>('/api/admin/items', { method: 'POST', body: JSON.stringify(item) }),

    // Categories — the taxonomy the engine covers. `inferenced: true` appends
    // the AI-classified pseudo-category, which is a valid endpoint category.
    listCategories: (inferenced = false) =>
        req<CategoryCatalog>(`/api/admin/categories${inferenced ? '?inferenced=true' : ''}`),

    // Plugins
    listPlugins: () => req<{ plugins: Plugin[] }>('/api/admin/plugins'),
    validatePlugin: (payload: { yaml?: string; manifest?: Plugin; name: string }) =>
        req<{ valid: boolean; errors: string[]; warnings: string[] }>('/api/admin/plugins/validate', {
            method: 'POST',
            body: JSON.stringify(payload),
        }),
    createPlugin: (plugin: Plugin) => req<Plugin>('/api/admin/plugins', { method: 'POST', body: JSON.stringify(plugin) }),
    savePlugin: (name: string, plugin: Plugin) =>
        req<Plugin>(`/api/admin/plugins/${encodeURIComponent(name)}`, { method: 'PUT', body: JSON.stringify(plugin) }),
    deletePlugin: (name: string) =>
        req<{ deleted: boolean }>(`/api/admin/plugins/${encodeURIComponent(name)}`, { method: 'DELETE' }),

    // Env
    listEnv: () => req<{ vars: EnvVar[] }>('/api/admin/env'),
    saveEnv: (vars: EnvVar[]) => req<{ vars: EnvVar[] }>('/api/admin/env', { method: 'PUT', body: JSON.stringify({ vars }) }),

    // Search — `save` asks the engine to persist the results it returns. Only
    // sources with `persist: true` are ever sent when it is set. Paginated:
    // `page` is 1-based; the response reports total / totalPages. `searchId`
    // identifies one executed search so that non-persisted results paginate
    // against a stable snapshot; it is minted per Search click and reused for
    // every page of that query.
    search: (query: string, sources: string[], save = false, page = 1, pageSize = 20, searchId?: string) =>
        req<PagedSearch>('/api/admin/search', {
            method: 'POST',
            body: JSON.stringify({ query, sources, save, page, pageSize, searchId }),
        }),
    bulkSearch: (queries: string[], sources: string[], save = false, page = 1, pageSize = 20, searchId?: string) =>
        req<PagedSearch>('/api/admin/search/bulk', {
            method: 'POST',
            body: JSON.stringify({ queries, sources, save, page, pageSize, searchId }),
        }),
};
