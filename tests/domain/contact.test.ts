import { describe, expect, it } from 'vitest';
import { validateContact } from '../../src/domain/contact';

const base = { category: 'data', message: '本文', email: '', pageUrl: '' };

describe('validateContact', () => {
    it('必須項目だけで通り、前後の空白を除く', () => {
        expect(validateContact({ ...base, message: ' 本文\r\n2行目 ' })).toEqual({ ok: true, value: { ...base, message: '本文\n2行目' } });
        expect(validateContact({ category: 'other', message: 'x' })).toEqual({ ok: true, value: { category: 'other', message: 'x', email: '', pageUrl: '' } });
    });

    it.each([
        ['category', { category: 'unknown' }],
        ['category', { category: 'toString' }],
        ['message', { message: '  ' }],
        ['message', { message: 'あ'.repeat(4001) }],
        ['message', { message: 1 }],
        ['email', { email: 'a' }],
        ['email', { email: 'a@example.com\r\nBcc: b@example.com' }],
        ['email', { email: 'a@example.com,b@example.com' }],
        ['email', { email: '<a@example.com>' }],
        ['email', { email: `${'a'.repeat(250)}@example.com` }],
        ['pageUrl', { pageUrl: 'https://example.com/' }],
        ['pageUrl', { pageUrl: 'https://searoute.info.evil.test/' }],
        ['pageUrl', { pageUrl: 'https://searoute.info@evil.test/' }],
        ['pageUrl', { pageUrl: 'https://a:b@searoute.info/' }],
        ['pageUrl', { pageUrl: 'javascript:alert(1)' }],
        ['pageUrl', { pageUrl: 'https://searoute.info/\nx' }],
        ['pageUrl', { pageUrl: `https://searoute.info/${'a'.repeat(2048)}` }],
    ])('%s の不正な値を拒否する %#', (field, override) => {
        expect(validateContact({ ...base, ...override })).toEqual({ ok: false, field });
    });

    it.each([null, 'x', [], undefined])('オブジェクト以外を拒否する', (input) => {
        expect(validateContact(input).ok).toBe(false);
    });

    it('上限ちょうどは通る', () => {
        expect(validateContact({ ...base, message: 'あ'.repeat(4000), email: 'a+b@example.co.jp', pageUrl: 'https://searoute.info/route/x/?a=1' }).ok).toBe(true);
    });
});
