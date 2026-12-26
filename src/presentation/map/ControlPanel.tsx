/**
 * 地図右上のボタンと、押すと開くパネル（航路・地図・移動で共通）
 * - PC: ボタンの横に浮かぶ枠。スマホ: 画面下の四角い枠（上の角が丸い詳細ドロワーと見分けられる形にする）
 * - 詳細ドロワーより手前に出す。スマホではボタンに触れた時点でドロワーが最小化する（detailDrawerController）
 */
import { useCallback, useEffect, useRef } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ClosePanelContext } from './closePanelContext';
import { usePanelToggle } from './touchPanelToggle';
import { Icon } from '../common/Icon';

export interface ControlPanelProps {
    container: HTMLElement;
    label: string;
    icon: ReactNode;
    /** ボタンの右上に印を付ける（絞り込み中など） */
    marked?: boolean;
    /** パネルが開いたとき（中身の読み込みなど） */
    onOpen?: () => void;
    children: ReactNode;
}

export function ControlPanel({ container, label, icon, marked = false, onOpen, children }: ControlPanelProps) {
    const toggleRef = useRef<HTMLButtonElement | null>(null);
    const panelRef = useRef<HTMLDivElement | null>(null);
    const [open, setOpen] = usePanelToggle(container, toggleRef, panelRef);
    const closePanel = useCallback(() => setOpen(false), [setOpen]);
    useEffect(() => { if (open) onOpen?.(); }, [open, onOpen]);

    const closeOnEscape = (event: KeyboardEvent) => {
        if (event.key !== 'Escape' || !open) return;
        setOpen(false);
        toggleRef.current?.focus();
    };

    return createPortal(
        <>
            <button
                type="button"
                className={marked ? 'map-panel-toggle is-marked' : 'map-panel-toggle'}
                aria-label={label}
                aria-expanded={open}
                ref={toggleRef}
                // マウスとキーボードの操作。タッチは touchstart で開閉し、click は発生しない
                onClick={() => setOpen(!open)}
                onKeyDown={closeOnEscape}
            >
                {icon}
            </button>
            <div
                // 表示・非表示と開閉の動きは public/css/common.css の .map-panel
                className={open ? 'map-panel is-open' : 'map-panel'}
                ref={panelRef}
                onKeyDown={closeOnEscape}
            >
                {/* 閉じるのは click（touchstart で消すと、続く click が下の地図に届いて航路が開いてしまう） */}
                <div className="map-panel-backdrop" onClick={() => setOpen(false)}></div>
                <div className="map-panel-box">
                    <div className="map-panel-list">
                        <ClosePanelContext.Provider value={closePanel}>{children}</ClosePanelContext.Provider>
                    </div>
                    <button type="button" className="map-panel-close" aria-label="閉じる" onClick={() => setOpen(false)}>
                        <Icon className="fa-solid fa-xmark" />
                    </button>
                </div>
            </div>
        </>,
        container,
    );
}
