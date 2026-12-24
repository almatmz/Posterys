import { test, expect } from '@playwright/test';

test('sensitivity is synchronized with the current session', async ({ page, request }) => {
  await page.goto('/#camera');
  await page.getByLabel('Sensitivity').selectOption('high');
  await page.getByRole('button', { name: 'Start camera' }).click();
  await expect(page.getByTestId('session-status')).toHaveText('Session active');
  const id = await page.getByTestId('session-id').innerText();
  await expect
    .poll(async () => {
      const response = await request.get(`http://127.0.0.1:8000/sessions/${id}/settings`);
      return (await response.json()).sensitivity;
    })
    .toBe('high');
  await page.getByLabel('Sensitivity').selectOption('low');
  await expect
    .poll(async () => {
      const response = await request.get(`http://127.0.0.1:8000/sessions/${id}/settings`);
      return (await response.json()).sensitivity;
    })
    .toBe('low');
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect(page.getByTestId('session-status')).toHaveText('Session finished');
});
