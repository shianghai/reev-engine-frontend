import { useState } from 'react';
import { ImageIcon } from './icons';

export function Avatar({ imgUrl, initials }: { imgUrl?: string; initials: string }) {
    const [failed, setFailed] = useState(false);
    const box: React.CSSProperties = {
        width: 30, height: 30, borderRadius: 6, background: '#F1F5F9', overflow: 'hidden',
        display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 600, color: '#94A3B8',
    };
    if (imgUrl && !failed) {
        return (
            <div style={box}>
                <img
                    src={imgUrl}
                    alt=""
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    onError={() => setFailed(true)}
                />
            </div>
        );
    }
    return <div style={box}>{initials}</div>;
}

export function DetailImage({ imgUrl }: { imgUrl?: string }) {
    const [failed, setFailed] = useState(false);
    const box: React.CSSProperties = {
        marginBottom: 16, background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 10, padding: 10,
        overflow: 'hidden', minHeight: 120, display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexDirection: 'column', gap: 8,
    };
    if (imgUrl && !failed) {
        return (
            <div style={{ ...box, flexDirection: 'row', gap: 0 }}>
                <img
                    src={imgUrl}
                    alt=""
                    style={{ maxWidth: '100%', maxHeight: 220, borderRadius: 8, display: 'block' }}
                    onError={() => setFailed(true)}
                />
            </div>
        );
    }
    return (
        <div style={box}>
            <ImageIcon size={32} color="#CBD5E1" strokeWidth={1.5} />
            <div style={{ fontSize: 11, color: '#CBD5E1', fontWeight: 500 }}>
                {imgUrl ? 'Image unavailable' : 'No image available'}
            </div>
        </div>
    );
}
