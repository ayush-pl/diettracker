/**
 * Drives the web build like a phone user. Used by the app-tester agent (.claude/agents/app-tester.md).
 *
 *   import { openPhone } from '<repo>/scripts/app-test/phone.mjs';
 *   const phone = await openPhone({ out: '/some/dir' });
 *   await phone.onboard();
 *   await phone.tap('+ Add food');
 *   await phone.close();
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');

/**
 * @param {object} o
 * @param {string} o.out       Folder for screenshots
 * @param {string} [o.url]     Where serve.mjs is listening
 * @param {string} [o.profile] Browser profile folder; pass one to keep app data between runs
 * @param {boolean} [o.dark]   Dark mode
 */
export async function openPhone({ out, url = 'http://localhost:8090', profile = '', dark = false, width = 393, height = 851 }) {
  mkdirSync(out, { recursive: true });
  const context = await chromium.launchPersistentContext(profile, {
    viewport: { width, height },
    hasTouch: true,
    isMobile: true,
    colorScheme: dark ? 'dark' : 'light',
  });
  const page = context.pages()[0] ?? (await context.newPage());
  page.setDefaultTimeout(6000);
  /** Console errors and uncaught exceptions seen so far */
  const errors = [];
  page.on('pageerror', (e) => errors.push(`uncaught: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));

  const settle = (ms = 350) => page.waitForTimeout(ms);
  // Screens below the current one stay mounted, so always act on the last visible match
  const lastVisible = async (locator, what) => {
    const deadline = Date.now() + 6000;
    while (Date.now() < deadline) {
      for (const el of (await locator.all()).reverse()) if (await el.isVisible()) return el;
      await page.waitForTimeout(80);
    }
    throw new Error(`Not on screen: ${what}`);
  };
  const phone = {
    page,
    errors,
    settle,
    async goto(route = '/') {
      await page.goto(url + route);
      await settle(1500);
    },
    /** Tap by visible text or accessibility label. */
    async tap(text, { exact = true } = {}) {
      const el = await lastVisible(page.getByText(text, { exact }).or(page.getByLabel(text, { exact })), text);
      await el.tap();
      await settle();
    },
    /** Type into the input with this field label, accessibility label or placeholder. */
    async fill(label, value) {
      const byLabel = page.locator('input,textarea').and(page.getByLabel(label).or(page.getByPlaceholder(label)));
      const below = page.getByText(label, { exact: true }).locator('xpath=following-sibling::*[self::input or self::textarea][1]');
      await (await lastVisible(byLabel.or(below), `field "${label}"`)).fill(String(value));
      await settle(200);
    },
    /** What a user can read right now (top screen only). */
    async text() {
      return page.evaluate(() => {
        const seen = (el) => {
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height) return false;
          const x = Math.min(Math.max(r.left + r.width / 2, 0), innerWidth - 1);
          const y = r.top + r.height / 2;
          if (y < 0 || y > innerHeight) return false;
          const top = document.elementFromPoint(x, y);
          return !!top && (el.contains(top) || top.contains(el));
        };
        const lines = [];
        for (const el of document.querySelectorAll('body *')) {
          if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
            if (seen(el)) lines.push(`[input "${el.value || `(${el.placeholder})`}"]`);
          } else if ([...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && seen(el)) lines.push(el.textContent.trim());
        }
        return lines.join('\n');
      });
    },
    async scroll(dy) {
      await page.mouse.move(width / 2, height / 2);
      await page.mouse.wheel(0, dy);
      await settle();
    },
    /** Save a screenshot; returns its path. */
    async shot(name) {
      const file = path.join(out, `${name}.png`);
      await page.screenshot({ path: file });
      return file;
    },
    /** Get past onboarding with a typical vegetarian user. */
    async onboard({ age = 28, height: h = 172, weight = 74, target = 68, diet = 'Vegetarian' } = {}) {
      await phone.goto('/');
      await phone.fill('Age', age);
      await phone.fill('Height (cm)', h);
      await phone.fill('Weight (kg)', weight);
      await phone.fill('Target (kg)', target);
      await phone.tap(diet);
      await phone.tap('Start tracking');
      await settle(800);
    },
    close: () => context.close(),
  };
  return phone;
}
