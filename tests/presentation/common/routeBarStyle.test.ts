import { describe, expect, it } from 'vitest';
import { routeBarStyle } from '../../../src/presentation/common/routeBarStyle';

describe('routeBarStyle', () => {
    it('色は 16 進のときだけ使い、note で線種を変える', () => {
        expect(routeBarStyle({ color: '#ff0000' })).toEqual({ borderLeftColor: '#ff0000', borderLeftStyle: 'solid' });
        expect(routeBarStyle({ color: 'red;background:url(x)', note: 'season' })).toEqual({ borderLeftColor: '#1f4e79', borderLeftStyle: 'dashed' });
        expect(routeBarStyle({ note: 'suspend' })).toEqual({ borderLeftColor: '#1f4e79', borderLeftStyle: 'dotted' });
    });
});
