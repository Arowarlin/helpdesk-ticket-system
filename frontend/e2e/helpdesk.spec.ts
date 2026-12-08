import { expect, test, type Page } from '@playwright/test'

const DEMO_PASSWORD = 'Password123!'
const uniqueSubject = `E2E printer issue ${Date.now()}`

async function signInAs(page: Page, role: 'Administrator' | 'Support agent' | 'Requester') {
  await page.goto('/login')
  await page.getByRole('button', { name: role }).click()
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/$/)
}

test('administrator can sign in and see the dashboard', async ({ page }) => {
  await signInAs(page, 'Administrator')
  await expect(page.getByText('Ticket volume')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Tickets', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Team', exact: true })).toBeVisible()
})

test('administrator can create a ticket', async ({ page }) => {
  await signInAs(page, 'Administrator')

  await page.getByRole('link', { name: 'Tickets' }).click()
  await page.getByRole('link', { name: 'New ticket' }).first().click()

  await page.getByLabel('Subject').fill(uniqueSubject)
  await page
    .getByLabel('Description')
    .fill('The third-floor printer is offline and the team cannot print client documents.')
  await page.getByLabel('Priority').selectOption('high')
  await page.getByRole('button', { name: 'Create ticket' }).click()

  await expect(page).toHaveURL(/\/tickets\/\d+$/)
  await expect(page.getByRole('heading', { name: uniqueSubject })).toBeVisible()
  await expect(page.getByText('Open', { exact: true }).first()).toBeVisible()
})

test('administrator can start work and reply to a ticket', async ({ page }) => {
  await signInAs(page, 'Administrator')

  await page.getByRole('link', { name: 'Tickets' }).click()
  await page.getByRole('link', { name: 'New ticket' }).first().click()
  await page.getByLabel('Subject').fill(uniqueSubject)
  await page
    .getByLabel('Description')
    .fill('The third-floor printer is offline and the team cannot print client documents.')
  await page.getByRole('button', { name: 'Create ticket' }).click()

  await page.getByRole('button', { name: 'Start working' }).click()
  await expect(page.getByRole('button', { name: 'Resolve ticket' })).toBeVisible()

  const reply = `E2E reply ${Date.now()}: checking the printer queue.`
  await page.getByLabel('Reply or internal note').fill(reply)
  await page.getByRole('button', { name: 'Send reply' }).click()
  await expect(page.getByText(reply)).toBeVisible()
})

test('requester cannot access admin team management', async ({ page }) => {
  await signInAs(page, 'Requester')

  await page.goto('/admin/users')
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('link', { name: 'Team' })).toHaveCount(0)
})

test('demo password is the documented one', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Email address').fill('admin@helpdesk.test')
  await page.getByLabel('Password').fill(DEMO_PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/$/)
})
