/**
 * 詳細ドロワーが地図を隠す広さ
 * スマホの高さは測らない。検索・共有リンクでは開く前（または最小化中）に地図を動かすので、開いたときの高さで計算する
 */
import { DRAWER_DESKTOP_MIN_WIDTH, DRAWER_MID_RATIO } from '../../config/drawerLayout';

export interface DrawerElementLike {
    classList: { contains(token: string): boolean };
    getBoundingClientRect?: () => { width: number; height: number };
    offsetWidth?: number;
}

export interface DrawerSpaceEnvironment {
    documentRef?: { getElementById(id: string): DrawerElementLike | null };
    windowRef?: { innerWidth: number; innerHeight: number };
}

/** PC は左（ドロワーの幅）、スマホは下（開いたときの高さ）。ドロワーがなければどちらも 0 */
export function getDrawerSpace({ documentRef = document, windowRef = globalThis }: DrawerSpaceEnvironment = {}, drawerWidth = 0): { left: number; bottom: number } {
    const drawer = documentRef.getElementById('detail-drawer');
    if (!drawer) return { left: 0, bottom: 0 };
    if (windowRef.innerWidth >= DRAWER_DESKTOP_MIN_WIDTH) {
        return { left: drawerWidth || drawer.getBoundingClientRect?.().width || drawer.offsetWidth || 0, bottom: 0 };
    }
    return { left: 0, bottom: windowRef.innerHeight * DRAWER_MID_RATIO };
}

/** 地点を、ドロワーを除いた範囲の中央に出すための flyTo の offset */
export function getDrawerCenterOffset(environment?: DrawerSpaceEnvironment): [number, number] {
    const { left, bottom } = getDrawerSpace(environment);
    return [left / 2, -bottom / 2];
}
