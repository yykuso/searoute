/**
 * プライバシーポリシーモーダル（#privacy-policy-window）
 */
import { useEffect } from 'react';
import { useModalController, useModalElement } from './ModalContext';
import { Icon } from './Icon';
import { PrivacyPolicyContent } from './PrivacyPolicyContent';

export function PrivacyPolicyWindow() {
    const modals = useModalController();
    const { state, ref } = useModalElement('privacy');

    useEffect(() => {
        const handleKeydown = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && modals.isOpen('privacy')) {
                modals.close('privacy');
            }
        };
        document.addEventListener('keydown', handleKeydown);
        return () => document.removeEventListener('keydown', handleKeydown);
    }, [modals]);

    return (
        <div id="privacy-policy-window" className="text-xs" style={{ display: state.open ? 'block' : 'none' }} role="dialog" aria-modal="true" aria-labelledby="privacy-policy-title" tabIndex={-1} ref={ref}>
            <div className="modal-header">
                <button type="button" className="modal-close-btn" id="privacy-close-top-btn" aria-label="閉じる" onClick={() => modals.close('privacy')}>
                    <Icon className="fa-solid fa-xmark" />
                </button>
            </div>
            <h2 id="privacy-policy-title" className="heading-tag">プライバシーポリシー</h2>
            <PrivacyPolicyContent />
        </div>
    );
}
