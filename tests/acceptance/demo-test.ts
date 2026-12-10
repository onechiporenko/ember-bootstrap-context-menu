import { settled, triggerEvent, visit } from '@ember/test-helpers';
import { setupApplicationTest } from 'dummy/tests/helpers';
import { module, test } from 'qunit';

const MENU = '.context-menu-wrapper>.dropdown-menu.show';
const SUBMENU_OF_ITEM_3 = `${MENU}>li:nth-of-type(3)>.dropdown-menu.show`;

function viewport(): { width: number; height: number } {
  return {
    width: document.documentElement.clientWidth,
    height: document.documentElement.clientHeight,
  };
}

function rectOf(selector: string): DOMRect {
  const el = document.querySelector(selector);
  if (!el) {
    throw new Error(`Element not found: ${selector}`);
  }
  return el.getBoundingClientRect();
}

function assertInsideViewport(assert: Assert, rect: DOMRect, label: string) {
  const { width, height } = viewport();
  assert.true(rect.left >= -0.5, `${label}: left (${rect.left}) >= 0`);
  assert.true(rect.top >= -0.5, `${label}: top (${rect.top}) >= 0`);
  assert.true(
    rect.right <= width + 0.5,
    `${label}: right (${rect.right}) <= ${width}`,
  );
  assert.true(
    rect.bottom <= height + 0.5,
    `${label}: bottom (${rect.bottom}) <= ${height}`,
  );
}

// Every opened (sub)menu must be inside the viewport, otherwise scrollbars appear
function assertNoScrollbars(assert: Assert) {
  document
    .querySelectorAll('.context-menu-wrapper .dropdown-menu.show')
    .forEach((menu, i) => {
      assertInsideViewport(assert, menu.getBoundingClientRect(), `menu #${i}`);
    });
}

// Real `mouseenter` doesn't bubble, unlike the one fired by `triggerEvent`
async function hover(selector: string) {
  const el = document.querySelector(selector) as HTMLElement;
  el.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }));
  await settled();
}

async function openContextMenu(selector: string, x: number, y: number) {
  await triggerEvent(selector, 'contextmenu', {
    clientX: x,
    clientY: y,
    pageX: x,
    pageY: y,
  });
}

module('Acceptance | demo', function (hooks) {
  setupApplicationTest(hooks);

  test('enabled submenu', async function (assert) {
    await visit('/demo');
    await triggerEvent('#menu-two-levels', 'contextmenu');
    assert.dom('.context-menu-wrapper').exists();
    await triggerEvent(
      '.context-menu-wrapper>.dropdown-menu.show>li:nth-of-type(3)',
      'mouseenter',
    );
    assert
      .dom('.context-menu-wrapper>.dropdown-menu.show>li:nth-of-type(3)>.show')
      .exists();
  });

  test('dinabled submenu', async function (assert) {
    await visit('/demo');
    await triggerEvent('#menu-two-levels', 'contextmenu');
    assert.dom('.context-menu-wrapper').exists();
    assert
      .dom('.context-menu-wrapper>.dropdown-menu.show>li:nth-of-type(4)>a')
      .hasClass('disabled');
    await triggerEvent(
      '.context-menu-wrapper>.dropdown-menu.show>li:nth-of-type(4)',
      'mouseenter',
    );
    assert
      .dom('.context-menu-wrapper>.dropdown-menu.show>li:nth-of-type(4)>.show')
      .doesNotExist();
  });

  module('viewport', function (nestedHooks) {
    let styleTag: HTMLStyleElement | undefined;
    let originalContainerStyle = '';
    let originalTestingStyle = '';

    nestedHooks.beforeEach(function () {
      // The default test container is scaled and smaller than the window.
      // Make it cover the window so pointer coordinates equal layout coordinates.
      const container = document.querySelector<HTMLElement>(
        '#ember-testing-container',
      ) as HTMLElement;
      const testing = document.querySelector<HTMLElement>(
        '#ember-testing',
      ) as HTMLElement;
      originalContainerStyle = container.getAttribute('style') ?? '';
      originalTestingStyle = testing.getAttribute('style') ?? '';
      container.style.cssText =
        'position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; border: 0; overflow: auto; z-index: 9999; background: #fff;';
      testing.style.cssText =
        'width: 100%; height: 100%; transform: none; position: relative;';
    });

    nestedHooks.afterEach(function () {
      styleTag?.remove();
      styleTag = undefined;
      document
        .querySelector('#ember-testing-container')
        ?.setAttribute('style', originalContainerStyle);
      document
        .querySelector('#ember-testing')
        ?.setAttribute('style', originalTestingStyle);
    });

    test('menu is opened at the pointer when there is enough space', async function (assert) {
      await visit('/demo');
      await openContextMenu('#menu-two-levels', 50, 100);
      const rect = rectOf(MENU);
      assert.true(Math.abs(rect.left - 50) <= 5, 'left is near the pointer x');
      assert.true(Math.abs(rect.top - 100) <= 5, 'top is near the pointer y');
      assertNoScrollbars(assert);
    });

    test('menu is shifted left near the right edge', async function (assert) {
      await visit('/demo');
      const { width } = viewport();
      await openContextMenu('#menu-two-levels', width - 5, 100);
      assertInsideViewport(assert, rectOf(MENU), 'menu');
      assertNoScrollbars(assert);
    });

    test('menu is shifted up near the bottom edge', async function (assert) {
      await visit('/demo');
      const { height } = viewport();
      await openContextMenu('#menu-two-levels', 50, height - 5);
      assertInsideViewport(assert, rectOf(MENU), 'menu');
      assertNoScrollbars(assert);
    });

    test('menu is shifted near the bottom-right corner', async function (assert) {
      await visit('/demo');
      const { width, height } = viewport();
      await openContextMenu('#menu-two-levels', width - 1, height - 1);
      assertInsideViewport(assert, rectOf(MENU), 'menu');
      assertNoScrollbars(assert);
    });

    test('submenu opens to the end when there is enough space', async function (assert) {
      await visit('/demo');
      await openContextMenu('#menu-two-levels', 20, 100);
      await triggerEvent(`${MENU}>li:nth-of-type(3)`, 'mouseenter');
      const menu = rectOf(MENU);
      const submenu = rectOf(SUBMENU_OF_ITEM_3);
      assert.true(submenu.left >= menu.right - 20, 'submenu is on the right');
      assertInsideViewport(assert, submenu, 'submenu');
    });

    test('submenu flips to the start side near the right edge', async function (assert) {
      await visit('/demo');
      const { width } = viewport();
      await openContextMenu('#menu-two-levels', width - 200, 100);
      await triggerEvent(`${MENU}>li:nth-of-type(3)`, 'mouseenter');
      const menu = rectOf(MENU);
      const submenu = rectOf(SUBMENU_OF_ITEM_3);
      assert.true(
        submenu.right <= menu.left + 20,
        'submenu is on the left of the menu',
      );
      assertInsideViewport(assert, submenu, 'submenu');
      assertNoScrollbars(assert);
    });

    test('submenu is shifted up near the bottom edge', async function (assert) {
      await visit('/demo');
      const { height } = viewport();
      await openContextMenu('#menu-two-levels', 20, height - 5);
      await triggerEvent(`${MENU}>li:nth-of-type(3)`, 'mouseenter');
      assertInsideViewport(assert, rectOf(SUBMENU_OF_ITEM_3), 'submenu');
      assertNoScrollbars(assert);
    });

    test('submenu stays visible when it does not fit on any side', async function (assert) {
      styleTag = document.createElement('style');
      styleTag.textContent = '.dropdown-menu { min-width: 60vw !important; }';
      document.head.appendChild(styleTag);
      await visit('/demo');
      await openContextMenu('#menu-two-levels', 0, 100);
      await triggerEvent(`${MENU}>li:nth-of-type(3)`, 'mouseenter');
      assertInsideViewport(assert, rectOf(SUBMENU_OF_ITEM_3), 'submenu');
      assertNoScrollbars(assert);
    });

    test('submenu position is reset after it is closed', async function (assert) {
      await visit('/demo');
      const { width } = viewport();
      await openContextMenu('#menu-two-levels', width - 200, 100);
      await triggerEvent(`${MENU}>li:nth-of-type(3)`, 'mouseenter');
      const submenu = document.querySelector<HTMLElement>(
        SUBMENU_OF_ITEM_3,
      ) as HTMLElement;
      assert.notStrictEqual(submenu.style.right, '', 'flipped while hovered');
      await triggerEvent(`${MENU}>li:nth-of-type(3)`, 'mouseleave');

      assert.dom(submenu).doesNotHaveClass('show');
      assert.strictEqual(submenu.style.left, '', 'left is reset');
      assert.strictEqual(submenu.style.right, '', 'right is reset');
      assert.strictEqual(submenu.style.transform, '', 'transform is reset');
    });

    test('every level of a three-level menu is inside the viewport', async function (assert) {
      await visit('/demo');
      const { width, height } = viewport();
      await openContextMenu('#menu-many-levels', width - 150, height - 150);
      await hover(`${MENU}>li:nth-of-type(1)`);
      const level2 = `${MENU}>li:nth-of-type(1)>.dropdown-menu.show`;
      assertInsideViewport(assert, rectOf(level2), 'level 2');
      await hover(`${level2}>li:nth-of-type(2)`);
      const level3 = `${level2}>li:nth-of-type(2)>.dropdown-menu.show`;
      assertInsideViewport(assert, rectOf(level3), 'level 3');
      await hover(`${level3}>li:nth-of-type(3)`);
      const level4 = `${level3}>li:nth-of-type(3)>.dropdown-menu.show`;
      assertInsideViewport(assert, rectOf(level4), 'level 4');
      assertNoScrollbars(assert);
    });
  });
});
