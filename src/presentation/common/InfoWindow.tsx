/**
 * サイト情報モーダル（#info-window）
 */
import { useEffect } from 'react';
import type { MouseEvent } from 'react';
import { useModalController, useModalElement } from './ModalContext';
import { Icon } from './Icon';
import { DeveloperInfoContent, SiteInfoContent } from './SiteInfoContent';

export function InfoWindow({ buildNumber }: { buildNumber: string }) {
    const modals = useModalController();
    const { state, ref } = useModalElement('info');

    // Escape で閉じる（プライバシーポリシーが前面にある場合はそちらを優先）
    useEffect(() => {
        const handleKeydown = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && modals.isOpen('info') && !modals.isOpen('privacy')) {
                modals.close('info');
            }
        };
        document.addEventListener('keydown', handleKeydown);
        return () => document.removeEventListener('keydown', handleKeydown);
    }, [modals]);

    const openPrivacyPolicy = (event: MouseEvent<HTMLButtonElement>) => {
        const trigger = event.currentTarget;
        modals.close('info', { restoreFocus: false });
        modals.open('privacy', { trigger, focusCloseButton: true });
    };

    return (
        <div id="info-window" className="text-xs" style={{ display: state.open ? 'block' : 'none' }} ref={ref}>
            <div className="modal-header">
                <button type="button" className="modal-close-btn" id="info-close-top-btn" aria-label="閉じる" onClick={() => modals.close('info')}>
                    <Icon className="fa-solid fa-xmark" />
                </button>
            </div>
            <h2 className="heading-tag">サイト情報</h2>
            <SiteInfoContent
                buildNumber={buildNumber}
                privacyLink={(
                    <button type="button" id="info-privacy-policy-btn" className="pl-3 flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 font-bold text-sky-600 hover:underline" onClick={openPrivacyPolicy}>
                        <Icon className="fa-solid fa-lock" />
                        プライバシーポリシーを読む
                    </button>
                )}
            />
            <h2 className="heading-tag">開発者について</h2>
            <DeveloperInfoContent />
        </div>
    );
}
