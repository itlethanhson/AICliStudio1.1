import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from './fixtures/test.js';

test('Token Audit shows workspace totals, filters and Predict counts', async ({ app, studio }) => {
  const dir = path.join(studio.home, '.codex', 'sessions');
  fs.mkdirSync(dir, { recursive: true });
  const workspace = studio.workspaces.a;
  const timestamp = new Date().toISOString();
  fs.writeFileSync(
    path.join(dir, 'audit.jsonl'),
    [
      { type: 'session_meta', payload: { cwd: workspace, id: 'session-a' } },
      { type: 'turn_context', payload: { cwd: workspace, model: 'demo-model', turn_id: 'turn-a' } },
      {
        type: 'event_msg',
        timestamp,
        payload: {
          type: 'token_count',
          info: { last_token_usage: { input_tokens: 3500, output_tokens: 25 } },
        },
      },
    ]
      .map((row) => JSON.stringify(row))
      .join('\n'),
  );
  await studio.api('POST', '/token-audit/predict', { workspace, event: 'cached' });
  await app.keyboard.press('Control+k');
  await app.getByPlaceholder(/Gõ lệnh/).fill('token audit');
  await app.keyboard.press('Enter');
  await app.getByRole('button', { name: 'Token Audit' }).click();
  const panel = app.getByRole('region', { name: 'Token Audit' });
  await expect(panel.getByText('3.500', { exact: true }).first()).toBeVisible();
  await expect(panel.getByText(/1 gợi ý hiển thị/)).toBeVisible();
  await panel.getByLabel('Nhóm theo').selectOption('model');
  await expect(panel.getByRole('cell', { name: 'demo-model' })).toBeVisible();
  await panel.getByLabel('CLI', { exact: true }).selectOption('claude');
  await expect(panel.getByText(/Không có dữ liệu CLI/)).toBeVisible();
  await studio.api('PUT', '/context/settings', { workspace, historyEnabled: false });
  await studio.api('POST', '/token-audit/predict', { workspace, event: 'shown' });
  await panel.getByRole('button', { name: 'Làm mới' }).click();
  await expect(app.getByText(/Token Audit tạm dừng/)).toBeVisible();
  await studio.api('PUT', '/context/settings', { workspace, historyEnabled: true });
  const report = await studio.api<{predict: {shown:number}[]}>('GET', '/token-audit?workspace='+encodeURIComponent(workspace));
  expect(report.predict[0].shown).toBe(1);
  await app.keyboard.press('Escape');
  await expect(app.getByText(/Token Audit tạm dừng/)).toBeHidden();
  await expect(panel).toBeHidden();
});
