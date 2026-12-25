import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 412, height: 823 } });

test('地図画面：CSS が遅れて届いてもヘッダーが動かない', async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>((resolve) => { release = resolve; });
    await page.route('**/*.css*', async (route) => {
        await held;
        await route.continue();
    });
    // 外部の Web フォントの応答は待たない（遅れると、下の media="print" が残ったままになって落ちる）
    await page.route('https://fonts.googleapis.com/**', (route) => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.goto('/', { waitUntil: 'commit' });
    const header = page.locator('.site-header-map > div');
    await expect(header).toBeVisible();
    const before = await header.boundingBox();
    release();
    await expect.poll(() => page.locator('link[rel="stylesheet"][media="print"]').count()).toBe(0);
    expect(before).toEqual(await header.boundingBox());
    expect(before?.height).toBe(48);
});

test('地図画面：出典の文字が増えても右下の枠は動かず、地図の操作も邪魔しない', async ({ page }) => {
    await page.goto('/');
    const corner = page.locator('.maplibregl-ctrl-bottom-right');
    await expect(corner).toBeAttached();
    const box = await corner.boundingBox();
    expect(box?.x).toBe(0);
    expect(box?.width).toBe(412);
    await expect(corner).toHaveCSS('pointer-events', 'none');
});
