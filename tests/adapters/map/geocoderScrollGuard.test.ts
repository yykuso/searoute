// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { bindGeocoderScrollGuard } from '../../../src/adapters/map/geocoderScrollGuard';

function touch(type: string, y: number, target: Element): Event {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'touches', { value: [{ clientX: 0, clientY: y }] });
    target.dispatchEvent(event);
    return event;
}

/** 指を startY から endY へ動かし、touchmove が止められたかを返す */
function drag(target: Element, startY: number, endY: number): boolean {
    touch('touchstart', startY, target);
    return touch('touchmove', endY, target).defaultPrevented;
}

function setup({ scrollTop = 0, scrollHeight = 600, clientHeight = 300 } = {}) {
    const container = document.createElement('div');
    container.innerHTML = '<input class="maplibregl-ctrl-geocoder--input"><div class="suggestions-wrapper"><ul class="suggestions"><li>候補</li></ul></div>';
    document.body.append(container);
    const list = container.querySelector('.suggestions') as HTMLElement;
    Object.defineProperty(list, 'scrollTop', { value: scrollTop, writable: true });
    Object.defineProperty(list, 'scrollHeight', { value: scrollHeight });
    Object.defineProperty(list, 'clientHeight', { value: clientHeight });
    const unbind = bindGeocoderScrollGuard(container);
    return { container, list, item: list.querySelector('li') as HTMLElement, input: container.querySelector('input') as HTMLElement, unbind };
}

describe('bindGeocoderScrollGuard', () => {
    afterEach(() => { document.body.innerHTML = ''; });

    it('入力欄の上で指を動かしてもページをスクロールさせない', () => {
        const { input } = setup();
        expect(drag(input, 100, 50)).toBe(true);
    });

    it('候補リストが途中までのときはリストのスクロールを妨げない', () => {
        const { item } = setup({ scrollTop: 100 });
        expect(drag(item, 100, 50)).toBe(false);
        expect(drag(item, 50, 100)).toBe(false);
    });

    it('候補リストの上端でさらに下へ引っ張るとページへ伝えない', () => {
        const { item } = setup({ scrollTop: 0 });
        expect(drag(item, 50, 100)).toBe(true);
        expect(drag(item, 100, 50)).toBe(false);
    });

    it('候補リストの下端でさらに上へ引っ張るとページへ伝えない', () => {
        const { item } = setup({ scrollTop: 300 });
        expect(drag(item, 100, 50)).toBe(true);
        expect(drag(item, 50, 100)).toBe(false);
    });

    it('候補リストがスクロールできないほど短いときは止める', () => {
        const { item } = setup({ scrollHeight: 200, clientHeight: 200 });
        expect(drag(item, 100, 50)).toBe(true);
        expect(drag(item, 50, 100)).toBe(true);
    });

    it('解除したあとは何もしない', () => {
        const { input, unbind } = setup();
        unbind();
        expect(drag(input, 100, 50)).toBe(false);
    });
});
