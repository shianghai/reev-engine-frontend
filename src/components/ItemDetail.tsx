import type { Item, SearchResult } from '../types';
import {
    buildDetailFields, catBg, catColor, makeStars, tierBg, tierColor, tierLabel, trustColor,
} from '../theme';
import { DetailImage } from './Avatar';
import { ChevronLeft, ExternalLink, TrashIcon } from './icons';
import { StarRow } from './icons';

interface Props {
    /**
     * A stored item, or a search result that has not been saved yet — the two
     * share every field the detail view renders except the identifiers.
     */
    item: Item | SearchResult;
    onBack: () => void;
    /** Omitted for unsaved search results, which have nothing to delete. */
    onDelete?: () => void;
    /** Extra header controls, e.g. Save Item on a search result. */
    actions?: React.ReactNode;
}

const cardHeader: React.CSSProperties = {
    padding: '10px 14px', background: '#F8FAFC', fontSize: 10, fontWeight: 600, color: '#94A3B8',
    textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid #E2E8F0',
};

export function ItemDetail({ item, onBack, onDelete, actions }: Props) {
    const stored = item as Partial<Item>;
    const info = item.itemInfo || {};
    const rating = info.rating != null ? info.rating : info.average_rating != null ? info.average_rating : null;
    const { groups, schemaLabel } = buildDetailFields(info, item.category);
    const displayTitle = info.title || info.name || info.display_name || info.username || item.searchPhrase || '';
    const imgUrl = info.image_url || info.album_art_url || info.logo_url || info.flag_url;
    const reviewCount = info.review_count || info.rating_count;
    const reviews: any[] = Array.isArray(info.reviews) ? info.reviews : [];

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            {/* Header */}
            <div style={{ padding: '14px 28px', borderBottom: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0, background: 'white' }}>
                <button onClick={onBack} style={{ width: 30, height: 30, border: '1px solid #E2E8F0', borderRadius: 7, background: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <ChevronLeft size={15} color="#64748B" />
                </button>
                <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 16, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{displayTitle}</div>
                </div>
                <span style={{ fontSize: 9, fontWeight: 600, padding: '3px 8px', borderRadius: 4, background: '#F0F9FF', color: '#0369A1' }}>{schemaLabel}</span>
                <span style={{ fontSize: 10, fontWeight: 600, padding: '3px 8px', borderRadius: 4, background: catBg(item.category), color: catColor(item.category), textTransform: 'uppercase' }}>{item.category}</span>
                {actions}
                {onDelete && (
                    <button onClick={onDelete} style={{ padding: '6px 12px', background: 'white', color: '#EF4444', border: '1px solid #FECACA', borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <TrashIcon size={12} color="#EF4444" /> Delete
                    </button>
                )}
            </div>
            {/* Content */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '20px 28px 28px' }}>
                <div style={{ display: 'flex', gap: 24 }}>
                    {/* Left column */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <DetailImage imgUrl={imgUrl} />
                        {rating != null && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, padding: '10px 14px', background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 8 }}>
                                <StarRow stars={makeStars(rating)} size={16} />
                                <span style={{ fontSize: 14, fontWeight: 700, color: '#B45309' }}>{String(rating)}</span>
                                <span style={{ fontSize: 11, color: '#92400E' }}>/ 5.0</span>
                                {reviewCount ? (
                                    <>
                                        <span style={{ fontSize: 11, color: '#92400E', marginLeft: 4 }}>·</span>
                                        <span style={{ fontSize: 11, color: '#92400E' }}>{Number(reviewCount).toLocaleString()} ratings</span>
                                    </>
                                ) : null}
                            </div>
                        )}
                        {groups.map((grp) => (
                            <div key={grp.label} style={{ marginBottom: 16 }}>
                                <div style={{ fontSize: 10, fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>{grp.label}</div>
                                <div style={{ background: 'white', border: '1px solid #E2E8F0', borderRadius: 10, overflow: 'hidden' }}>
                                    {grp.fields.map((fd) => (
                                        <div key={fd.key} style={{ display: 'grid', gridTemplateColumns: '130px 1fr', borderBottom: '1px solid #F1F5F9' }}>
                                            <div style={{ padding: '10px 12px', background: '#F8FAFC', fontSize: 11, fontWeight: 600, color: '#64748B', display: 'flex', alignItems: 'flex-start' }}>{fd.label}</div>
                                            <div style={{ padding: '8px 12px' }}>
                                                {fd.isNa && <div style={{ fontSize: 12, color: '#CBD5E1', fontStyle: 'italic' }}>N/A</div>}
                                                {fd.isText && !fd.isNa && <div style={{ fontSize: 12, color: '#0F172A', fontFamily: fd.fontFamily }}>{fd.displayValue}</div>}
                                                {fd.isLongtext && <div style={{ fontSize: 12, color: '#475569', lineHeight: 1.6 }}>{fd.displayValue}</div>}
                                                {fd.isUrl && (
                                                    <a href={fd.rawValue} target="_blank" rel="noreferrer" style={{ fontSize: 11, color: '#0EA5E9', textDecoration: 'none', wordBreak: 'break-all', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                                        <ExternalLink size={10} color="#0EA5E9" />
                                                        {fd.displayValue}
                                                    </a>
                                                )}
                                                {fd.isBoolean && <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 4, background: fd.boolBg, color: fd.boolColor }}>{fd.displayValue}</span>}
                                                {fd.isTags && (
                                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                                        {fd.tagItems.map((t, i) => (
                                                            <span key={i} style={{ fontSize: 10, padding: '2px 8px', background: '#F1F5F9', border: '1px solid #E2E8F0', borderRadius: 4, color: '#475569' }}>{t.val}</span>
                                                        ))}
                                                    </div>
                                                )}
                                                {fd.isRating && (
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                                        <StarRow stars={fd.ratingStars} size={13} />
                                                        <span style={{ fontSize: 12, fontWeight: 600, color: '#B45309' }}>{fd.displayValue}</span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                        {reviews.length > 0 && (
                            <div style={{ marginBottom: 16 }}>
                                <div style={{ fontSize: 10, fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>Reviews ({reviews.length})</div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                    {reviews.map((rev, i) => (
                                        <div key={i} style={{ padding: '12px 14px', background: 'white', border: '1px solid #E2E8F0', borderRadius: 8 }}>
                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                    <div style={{ width: 24, height: 24, borderRadius: '50%', background: '#E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, color: '#64748B' }}>
                                                        {String(rev.user || '?')[0].toUpperCase()}
                                                    </div>
                                                    <span style={{ fontSize: 12, fontWeight: 600, color: '#0F172A' }}>{rev.user}</span>
                                                </div>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                                    <StarRow stars={makeStars(rev.rating || 0)} size={11} />
                                                    <span style={{ fontSize: 10, color: '#94A3B8' }}>{rev.date}</span>
                                                </div>
                                            </div>
                                            <p style={{ fontSize: 12, color: '#475569', lineHeight: 1.5, margin: 0 }}>{rev.comment}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                    {/* Right column */}
                    <div style={{ width: 260, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <div style={{ background: 'white', border: '1px solid #E2E8F0', borderRadius: 10, padding: 14 }}>
                            <div style={{ fontSize: 10, fontWeight: 600, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>Trust Score</div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <span style={{ fontSize: 28, fontWeight: 700, color: trustColor(item.trustScore) }}>{item.trustScore}</span>
                                <div>
                                    <span style={{ fontSize: 11, color: '#64748B' }}>/ 10</span>
                                    <div style={{ marginTop: 2 }}>
                                        <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 6px', borderRadius: 3, background: tierBg(item.trustTier), color: tierColor(item.trustTier) }}>{tierLabel(item.trustTier)}</span>
                                    </div>
                                </div>
                            </div>
                            <div style={{ marginTop: 8, height: 4, background: '#E2E8F0', borderRadius: 2, overflow: 'hidden' }}>
                                <div style={{ height: '100%', borderRadius: 2, background: trustColor(item.trustScore), width: `${(item.trustScore || 0) * 10}%` }} />
                            </div>
                        </div>
                        <MetaCard title="Source" rows={[['Name', item.sourceName], ['Endpoint', item.sourceEndpoint || '', true], ['URL', item.sourceUrl || '', true]]} />
                        <div style={{ background: 'white', border: '1px solid #E2E8F0', borderRadius: 10, overflow: 'hidden' }}>
                            <div style={cardHeader}>Search</div>
                            <div style={{ padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                                <div>
                                    <div style={{ fontSize: 10, color: '#94A3B8', marginBottom: 2 }}>Phrase</div>
                                    <div style={{ fontSize: 13, fontWeight: 500 }}>{item.searchPhrase}</div>
                                </div>
                                <div>
                                    <div style={{ fontSize: 10, color: '#94A3B8', marginBottom: 2 }}>Category</div>
                                    <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 7px', borderRadius: 4, background: catBg(item.category), color: catColor(item.category), textTransform: 'uppercase' }}>{item.category}</span>
                                </div>
                            </div>
                        </div>
                        {/* Only a stored item has identifiers to show. */}
                        {stored._id
                            ? <MetaCard title="Identifiers" mono rows={[['_id', stored._id], ['id', stored.id || ''], ['__v', String(stored.__v ?? 0)]]} />
                            : (
                                <div style={{ background: '#F8FAFC', border: '1px dashed #CBD5E1', borderRadius: 10, padding: '12px 14px', fontSize: 11, color: '#64748B', lineHeight: 1.5 }}>
                                    Not saved — this result only exists in the current search.
                                </div>
                            )}
                    </div>
                </div>
            </div>
        </div>
    );
}

function MetaCard({ title, rows, mono }: { title: string; rows: [string, string, boolean?][]; mono?: boolean }) {
    return (
        <div style={{ background: 'white', border: '1px solid #E2E8F0', borderRadius: 10, overflow: 'hidden' }}>
            <div style={cardHeader}>{title}</div>
            <div style={{ padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                {rows.map(([label, value, forceMono]) => (
                    <div key={label}>
                        <div style={{ fontSize: 10, color: '#94A3B8', marginBottom: 2 }}>{label}</div>
                        <div
                            style={{
                                fontSize: mono ? 10 : forceMono ? 12 : 13,
                                fontWeight: mono || forceMono ? 400 : 500,
                                fontFamily: mono || forceMono ? "'JetBrains Mono',monospace" : 'inherit',
                                color: mono ? '#64748B' : forceMono ? '#475569' : '#0F172A',
                                wordBreak: 'break-all',
                            }}
                        >
                            {value}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
