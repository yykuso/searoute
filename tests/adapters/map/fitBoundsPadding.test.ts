import { describe, expect, it } from 'vitest';
import { getDrawerCenterOffset } from '../../../src/adapters/map/drawerSpace';
import { calculateFitBoundsPadding } from '../../../src/adapters/map/pmtilesLayerAdapter';

const DEFAULT = { top: 50, left: 50, right: 50, bottom: 50 };

describe('calculateFitBoundsPadding', () => {
    it('ドロワーが非表示の場合はデフォルトパディングを返す', () => {
        const drawer = { classList: { contains: () => true } };
        const documentRef = { getElementById: () => drawer };
        const result = calculateFitBoundsPadding({ documentRef });
        expect(result).toEqual(DEFAULT);
    });

    it('PC幅でドロワーが表示されている場合は left をドロワー幅+30 にする', () => {
        const drawer = { classList: { contains: () => false } };
        const documentRef = { getElementById: () => drawer };
        const windowRef = { innerWidth: 1024, innerHeight: 800 };
        const result = calculateFitBoundsPadding({ documentRef, windowRef, drawerWidth: 320 });
        expect(result.left).toBe(350);
        expect(result.bottom).toBe(50);
    });

    it('PC幅ではcontent幅ではなくドロワー外寸を使う', () => {
        const drawer = {
            classList: { contains: () => false },
            getBoundingClientRect: () => ({ width: 384, height: 768 }),
        };
        const documentRef = { getElementById: () => drawer };
        const windowRef = { innerWidth: 1024, innerHeight: 800 };

        const result = calculateFitBoundsPadding({ documentRef, windowRef });

        expect(result.left).toBe(414);
    });

    it('復元時はドロワーがまだ非表示でも表示領域を予約する', () => {
        const drawer = {
            classList: { contains: () => true },
            getBoundingClientRect: () => ({ width: 384, height: 768 }),
        };
        const documentRef = { getElementById: () => drawer };
        const windowRef = { innerWidth: 1024, innerHeight: 800 };

        const result = calculateFitBoundsPadding({
            documentRef,
            windowRef,
            reserveDrawerSpace: true,
        });

        expect(result.left).toBe(414);
    });

    it.each([
        ['まだ開いていない（検索・共有リンク）', 0, true],
        ['最小化している', 72, true],
        ['80%から30%へ縮めている途中', 640, false],
    ])('モバイル幅では今の高さではなく、開いたときの高さ（画面の30%）を下に空ける: %s', (_label, height, reserveDrawerSpace) => {
        const drawer = {
            classList: { contains: () => false },
            getBoundingClientRect: () => ({ width: 390, height }),
        };
        const documentRef = { getElementById: () => drawer };
        const windowRef = { innerWidth: 390, innerHeight: 800 };
        const result = calculateFitBoundsPadding({ documentRef, windowRef, reserveDrawerSpace });
        expect(result.bottom).toBe(270);
        expect(result.left).toBe(50);
    });

    it('ドロワー要素が存在しない場合はデフォルトパディングを返す', () => {
        const documentRef = { getElementById: () => null };
        const result = calculateFitBoundsPadding({ documentRef });
        expect(result).toEqual(DEFAULT);
    });
});

describe('getDrawerCenterOffset', () => {
    const documentRef = {
        getElementById: () => ({ classList: { contains: () => false }, getBoundingClientRect: () => ({ width: 384, height: 72 }) }),
    };

    it('モバイルではドロワーの半分だけ上、PCでは右へずらす', () => {
        expect(getDrawerCenterOffset({ documentRef, windowRef: { innerWidth: 390, innerHeight: 800 } })).toEqual([0, -120]);
        expect(getDrawerCenterOffset({ documentRef, windowRef: { innerWidth: 1024, innerHeight: 800 } })).toEqual([192, -0]);
    });
});
