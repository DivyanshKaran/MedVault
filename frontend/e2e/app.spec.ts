import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';

const PASSWORD = 'demo-visit-2468';
const KAVYA = 'kavya.iyer@demo.invalid';
const ANANYA = 'ananya.rao@demo.invalid';
const ADMIN = 'e2e.admin@demo.invalid'; // created by ./run.sh test
const pdf = { name: 'scan.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%demo\n') };

/** A signed-in person in their own browser. Any script error or blocked resource fails the test. */
const problems: string[] = [];
async function person(browser: Browser, email?: string, options: Parameters<Browser['newContext']>[0] = {}): Promise<Page> {
  const page = await (await browser.newContext(options)).newPage();
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/status of (400|401|403|404|409)|ERR_INTERNET_DISCONNECTED/.test(m.text()))
      problems.push(m.text());
  });
  if (email) {
    await page.goto('/login');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).not.toHaveURL(/login/);
  }
  return page;
}
test.afterEach(() => expect(problems.splice(0)).toEqual([]));

test('a visitor searches, picks a time, joins, and the choice survives', async ({ browser }) => {
  const page = await person(browser);
  await page.goto('/');
  await expect(page.locator('.doctor')).toHaveCount(8);
  await page.getByRole('button', { name: 'Pediatrician' }).click();
  await expect(page.locator('.doctor')).toHaveCount(1);
  await page.getByRole('button', { name: 'Clear search' }).click();
  await page.getByLabel('City').selectOption('Kochi');
  await page.locator('.time').first().click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Dr. Joseph Kurian');
  await expect(page.getByText('local time at the clinic')).toBeVisible(); // this browser is in New York
  const chosen = await page.locator('.time[aria-pressed=true]').textContent();
  await page.getByRole('button', { name: 'Sign in to book' }).click();
  await page.getByRole('link', { name: 'Create a patient account' }).click();
  await page.getByLabel('First name').fill('Asha');
  await page.getByLabel('Last name').fill('Menon');
  await page.getByLabel('Date of birth').fill('1990-05-01');
  await page.getByLabel('Phone').fill('12');
  await page.getByLabel('Email').fill(`asha-${Date.now()}@demo.invalid`);
  await page.getByLabel('Password').fill('four quiet green rivers');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('This is not a valid phone number.')).toBeVisible(); // next to the field, nothing lost
  await page.getByLabel('Phone').fill('+91 98765 43210');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.locator('.time[aria-pressed=true]')).toHaveText(chosen!);
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('What is it about?').fill('Knee pain');
  await page.getByRole('button', { name: 'Ask for this visit' }).click();
  await expect(page.locator('.ticket')).toContainText('Waiting for the doctor');
  await page.getByRole('button', { name: 'Choose another time' }).click();
  await page.getByRole('dialog').locator('.day-open').last().click();
  await page.getByRole('dialog').locator('.time').last().click();
  await page.getByRole('button', { name: 'Send new time' }).click();
  await expect(page.getByText('New time sent')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel visit' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel visit' }).click();
  await expect(page.locator('.ticket')).toContainText('Cancelled');
});

test('records stay closed until the patient agrees, and close again', async ({ browser }) => {
  const patient = await person(browser, KAVYA);
  const doctor = await person(browser, ANANYA);
  await patient.goto('/records');
  await patient.getByRole('button', { name: 'Add a document' }).click();
  await patient.getByLabel('Photo or PDF').setInputFiles(pdf);
  await patient.getByLabel('Name it').fill('Lipid profile');
  await patient.getByRole('dialog').getByRole('button', { name: 'Add', exact: true }).click();
  await expect(patient.getByRole('heading', { name: 'Lipid profile' })).toBeVisible();

  await doctor.goto('/practice/patients');
  await doctor.getByRole('link', { name: /Kavya Iyer/ }).click();
  await expect(doctor.getByText('Waiting for Kavya Iyer')).toBeVisible();
  await expect(doctor.getByText('Lipid profile')).toHaveCount(0);

  await patient.goto('/inbox');
  await patient.getByRole('button', { name: 'Yes, allow' }).click();
  await expect(patient.getByText('can now open your records')).toBeVisible();
  await doctor.reload();
  await expect(doctor.getByRole('heading', { name: 'Lipid profile' })).toBeVisible();
  await expect(doctor.getByRole('heading', { name: 'Asthma' })).toBeVisible();

  await doctor.getByRole('button', { name: 'Write a prescription' }).click();
  await doctor.getByLabel('Medicine').fill('Atorvastatin');
  await doctor.getByLabel('Dose').fill('10 mg');
  await doctor.getByLabel('How often').fill('At night');
  await doctor.getByRole('button', { name: 'Send to patient' }).click();
  await expect(doctor.getByRole('heading', { name: 'Atorvastatin' })).toBeVisible();
  await patient.goto('/records/prescriptions');
  await expect(patient.getByRole('heading', { name: 'Atorvastatin' })).toBeVisible();

  await patient.goto('/records/access');
  await patient.getByRole('button', { name: 'Take back access' }).click();
  await expect(patient.getByText('Nobody but you')).toBeVisible();
  await doctor.reload();
  await expect(doctor.getByText('Closed to you')).toBeVisible();
  await expect(doctor.getByText('Lipid profile')).toHaveCount(0);
});

test('a doctor answers requests and paints the week, by mouse and by keyboard', async ({ browser }) => {
  const page = await person(browser, ANANYA);
  await expect(page.getByText('Urgent: within two days')).toBeVisible();
  await page.getByRole('button', { name: 'Confirm Rohan Das' }).first().click();
  await expect(page.getByText('Rohan Das has been told: confirmed.')).toBeVisible();
  await page.goto('/practice/schedule');
  for (let i = 0; i < 4; i += 1) await page.getByRole('button', { name: 'Next week', exact: true }).click(); // beyond the demo times
  const cell = (col: number, row: number) => page.locator(`[data-cell="${col}-${row}"]`);
  await cell(1, 9).scrollIntoViewIfNeeded();
  const from = (await cell(1, 6).boundingBox())!;
  await page.mouse.move(from.x + 30, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(from.x + 30, from.y + 10 + 34 * 3, { steps: 12 });
  await page.mouse.up();
  await expect(page.getByText('4 picked')).toBeVisible();
  await cell(1, 9).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await page.getByRole('button', { name: 'Open 5 for booking' }).click();
  await expect(page.locator('.week .cell-free')).toHaveCount(5);
  await cell(2, 9).click();
  await page.getByRole('button', { name: 'Remove 1 open' }).click();
  await expect(page.locator('.week .cell-free')).toHaveCount(4);
  await page.getByRole('button', { name: 'Copy to next week' }).click();
  await expect(page.getByText('4 times copied.')).toBeVisible();
  await expect(page.locator('.week .cell-free')).toHaveCount(4);
});

test('wrong doors, lost sessions and no connection are explained', async ({ browser }) => {
  const page = await person(browser, KAVYA);
  await page.goto('/admin');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Find a doctor who can see you soon');
  await page.goto('/visits/not-mine');
  await expect(page.getByText('This visit is not in your account')).toBeVisible();
  await page.goto('/nowhere');
  await expect(page.getByText('This page does not exist')).toBeVisible();

  await page.goto('/visits');
  await page.context().setOffline(true);
  await expect(page.getByText('You are offline.')).toBeVisible();
  await page.getByRole('navigation', { name: 'Main', exact: true }).getByRole('link', { name: 'Find a doctor' }).click();
  await expect(page.getByRole('heading', { name: 'No connection' })).toBeVisible();
  await page.context().setOffline(false);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('.doctor').first()).toBeVisible();

  await page.goto('/records');
  await expect(page.getByRole('heading', { name: 'Your records' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  await page.context().clearCookies();
  await page.getByRole('link', { name: 'Conditions' }).click();
  await expect(
    page
      .getByText('You have been signed out')
      .or(page.getByRole('heading', { name: 'Sign in' }))
      .first(),
  ).toBeVisible();
  await page.goto('/login?next=//evil.example');
  await page.getByLabel('Email').fill(KAVYA);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Find a doctor who can see you soon');
});

test('a new doctor is checked by an administrator before anyone can book', async ({ browser }) => {
  const doctor = await person(browser);
  const lastName = `Sen${Date.now()}`;
  await doctor.goto('/join/doctor');
  const fields = {
    'First name': 'Ira',
    'Last name': lastName,
    Specialty: 'Neurologist',
    Qualifications: 'DM Neurology',
    'Medical licence number': `T-${lastName}`,
    'Clinic or hospital': 'Riverbank Clinic',
    City: 'Ranchi',
    Phone: '+91 98765 43210',
    Email: `${lastName}@demo.invalid`,
    Password: 'four quiet green rivers',
  };
  for (const [label, value] of Object.entries(fields)) await doctor.getByLabel(label, { exact: false }).first().fill(value);
  await doctor.getByRole('button', { name: 'Create account' }).click();
  await doctor.getByRole('button', { name: 'Add a document' }).click();
  await doctor.getByLabel('Name', { exact: true }).fill('Licence 2026');
  await doctor.getByLabel('PDF').setInputFiles(pdf);
  await doctor.getByRole('dialog').getByRole('button', { name: 'Send' }).click();
  await expect(doctor.getByText('Being checked')).toBeVisible();
  const visitor = await person(browser);
  await visitor.goto(`/?q=${lastName}`);
  await expect(visitor.getByText('Nobody matches that search')).toBeVisible();

  const admin = await person(browser, ADMIN);
  const entry = admin.locator('.check', { hasText: lastName });
  const [file] = await Promise.all([admin.context().waitForEvent('page'), entry.getByRole('link', { name: /Open/ }).click()]);
  await file.close();
  await entry.getByRole('button', { name: /Accept/ }).click();
  await expect(admin.getByText(`Dr. Ira ${lastName} is verified and can be booked.`)).toBeVisible();
  await visitor.reload();
  await expect(visitor.locator('.doctor')).toHaveCount(1);
  await doctor.goto('/inbox');
  await expect(doctor.getByText('Your credentials are verified.')).toBeVisible();
  await admin.goto('/admin/people');
  await admin.getByLabel('Search by name or email').fill(lastName);
  await admin.getByRole('button', { name: `Close account of Dr. Ira ${lastName}` }).click();
  await admin.getByRole('dialog').getByRole('button', { name: 'Close account' }).click();
  await expect(admin.getByText('Account closed.')).toBeVisible();
  await doctor.goto('/practice');
  await expect(doctor.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});

const SCREENS: [string | undefined, string[]][] = [
  [undefined, ['/', '/login', '/join', '/join/doctor', '/help', '/privacy']],
  [KAVYA, ['/visits', '/urgent', '/records', '/records/conditions', '/records/access', '/inbox', '/account']],
  [ANANYA, ['/practice', '/practice/schedule', '/practice/patients', '/practice/profile']],
  [ADMIN, ['/admin', '/admin/people', '/admin/visits', '/admin/log']],
];
for (const [name, viewport] of [
  ['desktop', { width: 1360, height: 860 }],
  ['phone', { width: 360, height: 740 }],
] as const) {
  test(`accessibility and layout on every screen: ${name}`, async ({ browser }) => {
    test.setTimeout(180_000);
    for (const [who, paths] of SCREENS) {
      const page = await person(browser, who, { viewport, reducedMotion: 'reduce' });
      const doctor = who ? [] : [(await page.goto('/'), await page.locator('.doctor h2 a').first().getAttribute('href'))!];
      for (const path of [...paths, ...doctor]) {
        await page.goto(path);
        await page.waitForLoadState('networkidle');
        const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
        expect(violations.map((v) => `${path} ${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${path} scrolls sideways`).toBeLessThanOrEqual(0);
      }
    }
  });
}
