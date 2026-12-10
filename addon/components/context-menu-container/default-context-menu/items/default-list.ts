import Component from '@glimmer/component';
import { modifier } from 'ember-modifier';

import type { MenuItem } from '../../../../types/menu-item.interface';

export interface ContextMenuContainerDefaultContextMenuItemsDefaultListSignature {
  // The arguments accepted by the component
  Args: {
    item: MenuItem;
    hovered: boolean;
    menuItemClicked: (menuItem: MenuItem, e: Event) => void;
  };
  // Any blocks yielded by the component
  Blocks: {
    default: [];
  };
  // The element to which `...attributes` is applied in the component template
  Element: HTMLUListElement;
}

export default class ContextMenuContainerDefaultContextMenuItemsDefaultList extends Component<ContextMenuContainerDefaultContextMenuItemsDefaultListSignature> {
  // Keeps an opened submenu inside the viewport: flips it to the other side
  // when it doesn't fit horizontally and shifts it when it doesn't fit vertically
  fitIntoViewport = modifier((element: HTMLElement, [hovered]: [boolean]) => {
    const { style } = element;
    // bootstrap utilities (`start-100`, `ms-n2`, ...) are `!important`,
    // so inline overrides have to be `!important` too
    const props = ['left', 'right', 'margin-left', 'margin-right'];
    const reset = (): void =>
      props.forEach((prop) => style.removeProperty(prop));
    const place = (left: string, right: string, ml: string, mr: string): void =>
      [left, right, ml, mr].forEach((value, i) =>
        style.setProperty(props[i] as string, value, 'important'),
      );
    reset();
    style.transform = '';
    if (!hovered) {
      return;
    }
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = document.documentElement.clientHeight;

    let rect = element.getBoundingClientRect();
    if (rect.right > viewportWidth || rect.left < 0) {
      const opensToTheEnd = element.classList.contains('start-100');
      const overlap = '-0.5rem';
      if (opensToTheEnd) {
        place('auto', '100%', '0', overlap);
      } else {
        place('100%', 'auto', overlap, '0');
      }
      const flipped = element.getBoundingClientRect();
      const overflow = (r: DOMRect): number =>
        Math.max(0, -r.left) + Math.max(0, r.right - viewportWidth);
      if (overflow(flipped) < overflow(rect)) {
        rect = flipped;
      } else {
        reset();
      }
    }

    // Neither side fits entirely: slide over the parent menu so it stays visible
    let shiftX = 0;
    if (rect.right > viewportWidth) {
      shiftX = viewportWidth - rect.right;
    }
    if (rect.left + shiftX < 0) {
      shiftX = -rect.left;
    }

    let shiftY = 0;
    if (rect.bottom > viewportHeight) {
      shiftY = viewportHeight - rect.bottom;
    }
    if (rect.top + shiftY < 0) {
      shiftY = -rect.top;
    }
    if (shiftX || shiftY) {
      style.transform = `translate(${shiftX}px, ${shiftY}px)`;
    }
  });
}
