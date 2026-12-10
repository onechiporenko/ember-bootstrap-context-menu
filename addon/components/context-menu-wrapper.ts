import { action } from '@ember/object';
import { htmlSafe } from '@ember/template';
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import type { MenuItem } from 'ember-bootstrap-context-menu/types/menu-item.interface';
import { runTask } from 'ember-lifeline';

import type { MenuSettings } from '../types/menu-settings.interface';

export interface ContextMenuWrapperSignature {
  // The arguments accepted by the component
  Args: {
    settings: MenuSettings;
    onMenuItemClick: (menuItem: MenuItem) => void;
    onCloseMenu: () => void;
  };
  // Any blocks yielded by the component
  Blocks: {
    default: [];
  };
  // The element to which `...attributes` is applied in the component template
  Element: HTMLDivElement;
}

interface DropdownApi {
  toggleDropdown: () => void;
  openDropdown: () => void;
  closeDropdown: () => void;
}

export default class ContextMenuWrapper extends Component<ContextMenuWrapperSignature> {
  declare dropdownApiCloseDropdown: () => void;

  @tracked left?: number;
  @tracked top?: number;

  get styles(): ReturnType<typeof htmlSafe> {
    const left = this.left ?? this.args.settings.x;
    const top = this.top ?? this.args.settings.y;
    return htmlSafe(
      `left: ${left}px; top: ${top}px; position: absolute; z-index: 3000;`,
    );
  }

  // Shift the menu so it stays inside the viewport (no scrollbars near the right/bottom edges)
  protected fitIntoViewport(anchor: HTMLElement): void {
    const menu = anchor.parentElement?.querySelector<HTMLElement>(
      ':scope > .dropdown-menu',
    );
    if (!menu) {
      return;
    }
    const rect = menu.getBoundingClientRect();
    const anchorRect = (
      anchor.parentElement as HTMLElement
    ).getBoundingClientRect();
    // the menu is slightly offset from its wrapper (borders, dropdown spacer)
    const offsetX = rect.left - anchorRect.left;
    const offsetY = rect.top - anchorRect.top;
    const { x, y } = this.args.settings;
    const maxX = window.scrollX + document.documentElement.clientWidth;
    const maxY = window.scrollY + document.documentElement.clientHeight;
    this.left = Math.max(
      window.scrollX - offsetX,
      Math.min(x, maxX - rect.width - offsetX),
    );
    this.top = Math.max(
      window.scrollY - offsetY,
      Math.min(y, maxY - rect.height - offsetY),
    );
  }

  get overlayStyles(): ReturnType<typeof htmlSafe> {
    return htmlSafe(
      `position: fixed; width: ${window.innerWidth}px; height: ${window.innerHeight}px; z-index: 2999; top: 0; left: 0; cursor: default;`,
    );
  }

  @action
  storeDropdownApi(dropdownApi: DropdownApi, anchor: HTMLElement): void {
    this.dropdownApiCloseDropdown = dropdownApi.closeDropdown;
    runTask(
      this,
      () => {
        dropdownApi.openDropdown();
        runTask(this, () => this.fitIntoViewport(anchor), 1);
      },
      1,
    );
  }

  @action
  closeDropdown(): void {
    this.dropdownApiCloseDropdown();
    this.args.onCloseMenu();
  }

  @action
  menuItemClicked(menuItem: MenuItem, e: Event): boolean {
    e?.preventDefault();
    e?.stopPropagation();
    if (menuItem.submenu?.items?.length) {
      return false;
    }
    this.args.onMenuItemClick(menuItem);
    this.dropdownApiCloseDropdown();
    return false;
  }
}
