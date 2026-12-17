// Colour + formatting helpers, ported verbatim from the design concept's
// renderVals()/buildDetailFields() logic so the portal renders identically.
import { SCHEMA_REGISTRY } from './data/schemaRegistry.js';

export const trustColor = (sc: number): string => (sc >= 8 ? '#10B981' : sc >= 5 ? '#F59E0B' : '#EF4444');
export const trustBg = (sc: number): string => (sc >= 8 ? '#ECFDF5' : sc >= 5 ? '#FFFBEB' : '#FEF2F2');
export const tierLabel = (t: string): string =>
    t === 'paid_structured' ? 'Paid' : t === 'free_structured' ? 'Free' : 'Unstructured';
export const tierColor = (t: string): string =>
    t === 'paid_structured' ? '#0369A1' : t === 'free_structured' ? '#047857' : '#B45309';
export const tierBg = (t: string): string =>
    t === 'paid_structured' ? '#F0F9FF' : t === 'free_structured' ? '#ECFDF5' : '#FFFBEB';

const catColors: Record<string, string> = {
    google: '#4285F4', product: '#059669', bing: '#00809D', youtube: '#DC2626', movie: '#7C3AED',
    tvshow: '#7C3AED', music: '#DB2777', podcast: '#DB2777', videogame: '#7C3AED', book: '#92400E',
    anime: '#7C3AED', person: '#0369A1', athlete: '#0369A1', place: '#0D9488', country: '#0D9488',
    tourist_attraction: '#0D9488', fashion: '#DB2777', stock: '#059669', crypto: '#D97706',
    recipe: '#EA580C', restaurant: '#EA580C', news: '#1D4ED8', social_profile: '#7C3AED',
    social_post: '#7C3AED', artwork: '#9333EA', course: '#0369A1', academic_paper: '#0369A1',
    medical_condition: '#DC2626', drug: '#DC2626', event: '#D97706', sport_event: '#D97706',
    animal: '#059669', plant: '#059669', chemical_element: '#475569', weather: '#0EA5E9',
    software: '#475569', hardware: '#475569', vehicle: '#64748B', real_estate: '#64748B',
    job: '#0369A1', hotel: '#D97706', flight: '#0369A1', organization: '#475569',
    government: '#475569', legal_document: '#475569',
};
const catBgs: Record<string, string> = {
    google: '#EFF6FF', product: '#ECFDF5', bing: '#F0FDFA', youtube: '#FEF2F2', movie: '#F5F3FF',
    tvshow: '#F5F3FF', music: '#FDF2F8', podcast: '#FDF2F8', videogame: '#F5F3FF', book: '#FFFBEB',
    anime: '#F5F3FF', person: '#F0F9FF', athlete: '#F0F9FF', place: '#F0FDFA', country: '#F0FDFA',
    tourist_attraction: '#F0FDFA', fashion: '#FDF2F8', stock: '#ECFDF5', crypto: '#FFFBEB',
    recipe: '#FFF7ED', restaurant: '#FFF7ED', news: '#EFF6FF', social_profile: '#F5F3FF',
    social_post: '#F5F3FF', artwork: '#FAF5FF', course: '#F0F9FF', academic_paper: '#F0F9FF',
    medical_condition: '#FEF2F2', drug: '#FEF2F2', event: '#FFFBEB', sport_event: '#FFFBEB',
    animal: '#ECFDF5', plant: '#ECFDF5', chemical_element: '#F8FAFC', weather: '#F0F9FF',
    software: '#F8FAFC', hardware: '#F8FAFC', vehicle: '#F8FAFC', real_estate: '#F8FAFC',
    job: '#F0F9FF', hotel: '#FFFBEB', flight: '#F0F9FF', organization: '#F8FAFC',
    government: '#F8FAFC', legal_document: '#F8FAFC',
};
export const catColor = (c: string): string => catColors[c] || '#64748B';
export const catBg = (c: string): string => catBgs[c] || '#F1F5F9';

export interface Star {
    fill: string;
    stroke: string;
}
export const makeStars = (r: number): Star[] => {
    const s: Star[] = [];
    for (let i = 1; i <= 5; i++) {
        if (r >= i) s.push({ fill: '#F59E0B', stroke: '#F59E0B' });
        else if (r >= i - 0.5) s.push({ fill: '#FDE68A', stroke: '#F59E0B' });
        else s.push({ fill: 'none', stroke: '#CBD5E1' });
    }
    return s;
};

export function schemaTypeLabel(category: string): string {
    return (SCHEMA_REGISTRY as any)[category]?.label || category;
}

export interface DetailField {
    key: string;
    label: string;
    displayValue: string;
    rawValue: any;
    isText: boolean;
    isLongtext: boolean;
    isUrl: boolean;
    isBoolean: boolean;
    isTags: boolean;
    isRating: boolean;
    isNa: boolean;
    boolBg: string;
    boolColor: string;
    tagItems: { val: string }[];
    ratingStars: Star[];
    fontFamily: string;
}
export interface DetailGroup {
    label: string;
    fields: DetailField[];
}

export function buildDetailFields(
    info: Record<string, any>,
    category: string,
): { groups: DetailGroup[]; schemaLabel: string } {
    const reg = SCHEMA_REGISTRY as any;
    const schema = reg[category] || reg['google'] || null;
    if (!schema) return { groups: [], schemaLabel: 'Unknown' };

    const groupMap: Record<string, DetailField[]> = {};
    const base = (over: Partial<DetailField>): DetailField => ({
        key: '', label: '', displayValue: '', rawValue: '', isText: false, isLongtext: false,
        isUrl: false, isBoolean: false, isTags: false, isRating: false, isNa: false, boolBg: '',
        boolColor: '', tagItems: [], ratingStars: [], fontFamily: "'DM Sans',sans-serif", ...over,
    });

    for (const fd of schema.fields as Array<{ key: string; label: string; type: string; group?: string }>) {
        const val = info[fd.key];
        const isEmpty = val == null || val === '' || (Array.isArray(val) && val.length === 0);

        if (fd.type === 'image') {
            const g = fd.group || 'Media';
            (groupMap[g] ||= []).push(
                isEmpty
                    ? base({ key: fd.key, label: fd.label, displayValue: 'N/A', isText: true, isNa: true })
                    : base({ key: fd.key, label: fd.label, displayValue: String(val), rawValue: val, isUrl: true }),
            );
            continue;
        }

        const g = fd.group || 'Details';
        const list = (groupMap[g] ||= []);
        if (isEmpty) {
            list.push(base({ key: fd.key, label: fd.label, displayValue: 'N/A', isText: true, isNa: true }));
            continue;
        }

        switch (fd.type) {
            case 'text':
            case 'date':
                list.push(base({ key: fd.key, label: fd.label, displayValue: String(val), rawValue: val, isText: true }));
                break;
            case 'number':
                list.push(base({ key: fd.key, label: fd.label, isText: true, rawValue: val,
                    displayValue: typeof val === 'number' ? val.toLocaleString() : String(val),
                    fontFamily: "'JetBrains Mono',monospace" }));
                break;
            case 'currency':
                list.push(base({ key: fd.key, label: fd.label, isText: true, rawValue: val,
                    displayValue: typeof val === 'number'
                        ? '$' + val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                        : String(val),
                    fontFamily: "'JetBrains Mono',monospace" }));
                break;
            case 'percent':
                list.push(base({ key: fd.key, label: fd.label, isText: true, rawValue: val,
                    displayValue: typeof val === 'number' ? val.toFixed(2) + '%' : String(val),
                    fontFamily: "'JetBrains Mono',monospace" }));
                break;
            case 'longtext':
                list.push(base({ key: fd.key, label: fd.label, displayValue: String(val), rawValue: val, isLongtext: true }));
                break;
            case 'url':
                list.push(base({ key: fd.key, label: fd.label, displayValue: String(val), rawValue: val, isUrl: true }));
                break;
            case 'boolean':
                list.push(base({ key: fd.key, label: fd.label, rawValue: val, isBoolean: true,
                    displayValue: val ? 'Yes' : 'No', boolBg: val ? '#ECFDF5' : '#FEF2F2',
                    boolColor: val ? '#059669' : '#EF4444' }));
                break;
            case 'tags':
                list.push(base({ key: fd.key, label: fd.label, rawValue: val, isTags: true,
                    tagItems: (Array.isArray(val) ? val : [val]).map((v) => ({ val: String(v) })) }));
                break;
            case 'rating':
                list.push(base({ key: fd.key, label: fd.label, rawValue: val, isRating: true,
                    displayValue: String(val), ratingStars: makeStars(val) }));
                break;
            default:
                list.push(base({ key: fd.key, label: fd.label, displayValue: String(val), rawValue: val, isText: true }));
        }
    }

    const groups = Object.keys(groupMap).map((g) => ({ label: g, fields: groupMap[g] }));
    return { groups, schemaLabel: schema.label + ' · ' + schema.domain };
}
