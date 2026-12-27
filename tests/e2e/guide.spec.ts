import { test, expect } from './fixtures/test.js';

test('local help opens from the toolbar or palette, filters Vietnamese and loads every illustration', async ({
  app,
}) => {
  await app.getByRole('button', { name: 'Hướng dẫn sử dụng', exact: true }).click();
  const guide = app.getByRole('dialog', { name: 'Hướng dẫn sử dụng' });
  const chapters = guide.getByRole('navigation').getByRole('button');
  await expect(chapters).toHaveCount(11);
  for (let i = 0; i < 11; i++) {
    await chapters.nth(i).click();
    await expect(guide.getByRole('heading', { level: 1 })).toHaveText(await chapters.nth(i).innerText());
    if (i >= 2 && i <= 6)
      await expect
        .poll(() =>
          guide
            .locator('img')
            .evaluateAll(
              (imgs) => imgs.filter((img) => img instanceof HTMLImageElement && img.naturalWidth > 0).length,
            ),
        )
        .toBe(1);
  }
  const search = guide.getByRole('searchbox');
  await search.fill('ket noi tai khoan khac');
  await expect(chapters).toHaveCount(1);
  await expect(guide.getByRole('article')).toContainText('agy login');
  await search.fill('xyz00000');
  await expect(guide.getByRole('status')).toBeVisible();
  await app.keyboard.press('Escape');
  await expect(guide).toBeHidden();
  await app.keyboard.press('Control+k');
  await app.getByPlaceholder(/Gõ lệnh/).fill('huong dan');
  await app.keyboard.press('Enter');
  await expect(guide).toBeVisible();
  await app.setViewportSize({ width: 390, height: 780 });
  await expect(guide.getByRole('article')).toBeVisible();
  expect(await guide.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await guide.getByRole('button', { name: 'Đóng' }).click();
  await expect(guide).toBeHidden();
});
