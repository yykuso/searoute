import { describe, expect, it } from 'vitest';
import { parseCruiseIds } from '../../src/domain/seaRoute';

describe('parseCruiseIds', () => {
    it('カンマ区切りの ID を分ける。空・未設定なら空', () => {
        expect(parseCruiseIds('CRJP13001,CRJP13002')).toEqual(['CRJP13001', 'CRJP13002']);
        expect(parseCruiseIds('')).toEqual([]);
        expect(parseCruiseIds(undefined)).toEqual([]);
    });
});
