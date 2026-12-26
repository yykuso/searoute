/**
 * 地図コントロールのパネル開閉（クリック・タッチ）
 * - PC: ボタンのクリックで開閉（ControlPanel の onClick）。パネル外のクリックで閉じる
 * - タッチ: 1本指タップで開閉（最初のタップで地図を操作しない）。他のパネルは閉じ、パネル外のタッチで閉じる
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';

export interface PanelVisibility {
    isOpen(): boolean;
    setOpen(open: boolean): void;
}

let activePanelCloser: (() => void) | null = null;

export function bindTouchPanelToggle(
    toggleElement: HTMLElement,
    panelElement: HTMLElement,
    panel: PanelVisibility,
    { documentRef = document }: { documentRef?: Pick<Document, 'addEventListener' | 'removeEventListener'> } = {},
): () => void {
    const closePanel = () => {
        panel.setOpen(false);
        documentRef.removeEventListener('touchstart', handleOutsideTouch);
        if (activePanelCloser === closePanel) {
            activePanelCloser = null;
        }
    };

    const handleOutsideTouch = (event: Event) => {
        const target = event.target as Node | null;
        if (toggleElement.contains(target) || panelElement.contains(target)) return;
        closePanel();
    };

    const handleTouchStart = (event: TouchEvent) => {
        if (event.touches.length !== 1) return;

        event.preventDefault();
        event.stopPropagation();
        if (panel.isOpen()) {
            closePanel();
            return;
        }

        activePanelCloser?.();
        panel.setOpen(true);
        activePanelCloser = closePanel;
        documentRef.addEventListener('touchstart', handleOutsideTouch, { passive: true });
    };

    toggleElement.addEventListener('touchstart', handleTouchStart, { passive: false });

    return () => {
        closePanel();
        toggleElement.removeEventListener('touchstart', handleTouchStart);
    };
}

/**
 * コントロールのパネル表示状態（タッチでの開閉と、外側のクリックで閉じる処理を含む）
 * @param container MapLibre コントロールのコンテナ（この外側のクリックで閉じる）
 */
export function usePanelToggle(
    container: HTMLElement | null,
    toggleRef: RefObject<HTMLElement | null>,
    panelRef: RefObject<HTMLElement | null>,
): [boolean, (open: boolean) => void] {
    const [open, setOpenState] = useState(false);
    const openRef = useRef(false);

    const setOpen = useCallback((nextOpen: boolean) => {
        openRef.current = nextOpen;
        setOpenState(nextOpen);
    }, []);

    useEffect(() => {
        const toggleElement = toggleRef.current;
        const panelElement = panelRef.current;
        if (!container || !toggleElement || !panelElement) return undefined;

        return bindTouchPanelToggle(toggleElement, panelElement, {
            isOpen: () => openRef.current,
            setOpen,
        });
    }, [container, toggleRef, panelRef, setOpen]);

    useEffect(() => {
        if (!open || !container) return undefined;

        const handleOutsideClick = (event: MouseEvent) => {
            if (!container.contains(event.target as Node | null)) setOpen(false);
        };
        // capture: 途中で伝播を止める部品をクリックしたときも閉じる
        document.addEventListener('click', handleOutsideClick, true);
        return () => document.removeEventListener('click', handleOutsideClick, true);
    }, [open, container, setOpen]);

    return [open, setOpen];
}
