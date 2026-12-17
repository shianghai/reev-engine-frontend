import type { ToastType } from '../types';
import { CheckIcon, AlertCircle } from './icons';

export function Toast({ message, type }: { message: string; type: ToastType }) {
    return (
        <div
            style={{
                position: 'fixed', bottom: 20, right: 20, padding: '10px 18px', borderRadius: 8,
                background: type === 'success' ? '#10B981' : '#EF4444', color: 'white', fontSize: 13,
                fontWeight: 500, zIndex: 200, animation: 'toastSlide 0.3s',
                boxShadow: '0 8px 24px rgba(0,0,0,0.12)', display: 'flex', alignItems: 'center', gap: 8,
            }}
        >
            {type === 'success' ? <CheckIcon size={14} color="white" strokeWidth={2.5} /> : <AlertCircle size={14} color="white" strokeWidth={2.5} />}
            {message}
        </div>
    );
}
