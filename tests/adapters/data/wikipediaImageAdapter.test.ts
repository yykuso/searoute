import { afterEach, describe, expect, it, vi } from 'vitest';
import { findRouteImage, htmlToText } from '../../../src/adapters/data/wikipediaImageAdapter';

function jsonResponse(body: unknown, ok = true) {
    return { ok, json: async () => body } as Response;
}

function link(title: string) {
    return { title, url: `https://ja.wikipedia.org/wiki/${encodeURIComponent(title)}` };
}

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('htmlToText', () => {
    it('タグと文字参照を除いたテキストにする', () => {
        expect(htmlToText('<a href="//commons.wikimedia.org/wiki/User:X">User:X</a> &amp; <span>Y</span>')).toBe('User:X & Y');
        expect(htmlToText('<br>')).toBeUndefined();
        expect(htmlToText(undefined)).toBeUndefined();
    });
});

describe('findRouteImage', () => {
    it('サムネイルに加え、画像ファイルの作者・ライセンスを返す', async () => {
        const fetchMock = vi.fn()
            .mockResolvedValueOnce(jsonResponse({ query: { pages: { 1: { thumbnail: { source: 'https://upload.wikimedia.org/a.jpg' }, pageimage: 'A b.jpg' } } } }))
            .mockResolvedValueOnce(jsonResponse({
                query: {
                    pages: {
                        '-1': {
                            imageinfo: [{
                                descriptionurl: 'https://commons.wikimedia.org/wiki/File:A_b.jpg',
                                extmetadata: {
                                    Artist: { value: '<a href="//commons.wikimedia.org/wiki/User:X">User:X</a>' },
                                    LicenseShortName: { value: 'CC BY-SA 4.0' },
                                    LicenseUrl: { value: 'https://creativecommons.org/licenses/by-sa/4.0' },
                                },
                            }],
                        },
                    },
                },
            }));
        vi.stubGlobal('fetch', fetchMock);

        await expect(findRouteImage([link('東海汽船'), link('大島')])).resolves.toEqual({
            src: 'https://upload.wikimedia.org/a.jpg',
            title: '東海汽船',
            filePageUrl: 'https://commons.wikimedia.org/wiki/File:A_b.jpg',
            artist: 'User:X',
            license: 'CC BY-SA 4.0',
            licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
        });
        const pageUrl = String(fetchMock.mock.calls[0][0]);
        expect(pageUrl).toContain(`titles=${encodeURIComponent('東海汽船')}`);
        expect(pageUrl).toContain('prop=pageimages');
        expect(pageUrl).not.toContain('list=search');
        const creditUrl = String(fetchMock.mock.calls[1][0]);
        expect(creditUrl).toContain(`titles=${encodeURIComponent('File:A b.jpg')}`);
        expect(creditUrl).toContain('prop=imageinfo');
        expect(creditUrl).toContain('iiprop=url|extmetadata');
    });

    it('作者・ライセンスの取得に失敗しても画像は返す', async () => {
        vi.stubGlobal('fetch', vi.fn()
            .mockResolvedValueOnce(jsonResponse({ query: { pages: { 1: { thumbnail: { source: 'https://upload.wikimedia.org/a.jpg' }, pageimage: 'A.jpg' } } } }))
            .mockRejectedValueOnce(new Error('network')));

        await expect(findRouteImage([link('A')])).resolves.toEqual({ src: 'https://upload.wikimedia.org/a.jpg', title: 'A' });
    });

    it('1つ目の記事にサムネイルがなければ null を返し、2つ目の記事や作者情報は取りに行かない', async () => {
        const fetchMock = vi.fn()
            .mockResolvedValueOnce(jsonResponse({ query: { pages: { 1: {} } } }));
        vi.stubGlobal('fetch', fetchMock);

        await expect(findRouteImage([link('A'), link('B')])).resolves.toBeNull();
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('記事が無い・空なら null を返し、通信しない', async () => {
        const fetchMock = vi.fn();
        vi.stubGlobal('fetch', fetchMock);

        await expect(findRouteImage(undefined)).resolves.toBeNull();
        await expect(findRouteImage([])).resolves.toBeNull();
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('通信に失敗したら null を返す', async () => {
        vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('network')));

        await expect(findRouteImage([link('A')])).resolves.toBeNull();
    });
});
