export interface Item {
    _id: string;
    id?: string;
    category: string;
    sourceName: string;
    sourceUrl?: string;
    sourceEndpoint?: string;
    searchPhrase: string;
    trustScore: number;
    trustTier: string;
    __v?: number;
    itemInfo: Record<string, any>;
}

/** One category the engine covers, as returned by GET /api/admin/categories. */
export interface Category {
    /** Registry key — the value written to an endpoint's `category`. */
    key: string;
    label: string;
    domain: string;
    domainLabel: string;
    description: string;
    /** True for categories a plugin registered at runtime. */
    dynamic: boolean;
    /** Suggested values for an endpoint's `subcategory` (open vocabulary). */
    subcategories: string[];
}

export interface CategoryCatalog {
    count: number;
    domains: Array<{ key: string; label: string }>;
    categories: Category[];
    /** Flat union of every subcategory — independent of the category list. */
    subcategories: string[];
}

export interface Endpoint {
    name: string;
    path: string;
    category: string;
    /** Finer classification for items from this endpoint (e.g. "Feature Film"). */
    subcategory?: string;
    method: string;
    params?: Record<string, string>;
    searchParam?: string;
    transformer?: string | null;
    pagination?: any;
    schemaMapper?: Array<Record<string, string | string[]>>;
    [k: string]: any;
}

export interface PluginSchema {
    key: string;
    description?: string;
    fields: Record<string, string>;
}

export interface Plugin {
    name: string;
    displayName: string;
    version: string;
    enabled: boolean;
    auth: { type?: string; envVar?: string; [k: string]: any };
    behavior: { type?: string; [k: string]: any };
    baseUrl: string;
    trustScore: { source: number; tier: string; [k: string]: any };
    idProps: string[];
    persist: boolean;
    endpoints: Endpoint[];
    schemas: PluginSchema[];
    transformerCode: string;
    [k: string]: any;
}

export interface EnvVar {
    key: string;
    value: string;
    sensitive: boolean;
    section?: string;
    doc?: string;
}

export interface SearchResult {
    category: string;
    sourceName: string;
    sourceUrl: string;
    sourceEndpoint: string;
    searchPhrase: string;
    trustScore: number;
    trustTier: string;
    itemInfo: Record<string, any>;
}

export type ViewName = 'items' | 'plugins' | 'env' | 'search';
export type ToastType = 'success' | 'error';
