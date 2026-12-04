import { useState } from 'react'
import { Button, Collapse, Divider } from 'antd'
import { useAtom } from 'jotai'
import {
  ArrowDownFromLineIcon,
  ArrowUpFromLineIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  RotateCcwIcon
} from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { menuConfigAtom } from '@/jotai/device'
import type { MenuConfig, MenuItemId, SubMenuItemId } from '@/libs/menu-config'
import {
  DEFAULT_MENU_CONFIG,
  getParentMenuId,
  isSubMenuItem,
  MENU_ITEMS_META,
  PROTECTED_ITEMS,
  SUB_MENU_ITEMS_META
} from '@/libs/menu-config'
import * as storage from '@/libs/storage'

type SubMenuParent = 'video' | 'keyboard' | 'mouse'

const SUB_MENU_PARENTS: SubMenuParent[] = ['video', 'keyboard', 'mouse']

const iconButtonClass =
  'flex h-[24px] w-[24px] cursor-pointer items-center justify-center rounded text-neutral-300 hover:bg-neutral-700/70 hover:text-white'

const rowButtonClass =
  'flex h-[24px] w-[24px] cursor-pointer items-center justify-center rounded text-neutral-400 hover:bg-neutral-700/70 hover:text-white'

export const MenuCustomization = () => {
  const { t } = useTranslation()
  const [menuConfig, setMenuConfig] = useAtom(menuConfigAtom)
  const [localConfig, setLocalConfig] = useState<MenuConfig>(menuConfig)

  function labelOf(itemId: MenuItemId | SubMenuItemId): string {
    const meta = isSubMenuItem(itemId)
      ? SUB_MENU_ITEMS_META.find((m) => m.id === itemId)
      : MENU_ITEMS_META.find((m) => m.id === itemId)
    if (!meta) return itemId
    return t(meta.labelKey, meta.defaultLabel)
  }

  function save(): void {
    setMenuConfig(localConfig)
    storage.setMenuConfig(localConfig)
  }

  function reset(): void {
    setLocalConfig(DEFAULT_MENU_CONFIG)
  }

  function moveVisible(itemId: MenuItemId | SubMenuItemId, direction: 'up' | 'down'): void {
    const items = [...localConfig.visibleItems]
    const idx = items.indexOf(itemId)
    if (idx === -1) return

    const newIdx = direction === 'up' ? idx - 1 : idx + 1
    if (newIdx < 0 || newIdx >= items.length) return

    ;[items[idx], items[newIdx]] = [items[newIdx], items[idx]]
    setLocalConfig({ ...localConfig, visibleItems: items })
  }

  function toggleVisible(itemId: MenuItemId): void {
    if (PROTECTED_ITEMS.includes(itemId)) return

    const isVisible = localConfig.visibleItems.includes(itemId)
    if (isVisible) {
      setLocalConfig({
        ...localConfig,
        visibleItems: localConfig.visibleItems.filter((id) => id !== itemId),
        hiddenItems: [...localConfig.hiddenItems, itemId]
      })
    } else {
      setLocalConfig({
        ...localConfig,
        visibleItems: [...localConfig.visibleItems, itemId],
        hiddenItems: localConfig.hiddenItems.filter((id) => id !== itemId)
      })
    }
  }

  function moveSubItem(
    parent: SubMenuParent,
    itemId: SubMenuItemId,
    direction: 'up' | 'down'
  ): void {
    const items = [...localConfig.subMenus[parent]]
    const idx = items.indexOf(itemId as never)
    if (idx === -1) return

    const newIdx = direction === 'up' ? idx - 1 : idx + 1
    if (newIdx < 0 || newIdx >= items.length) return

    ;[items[idx], items[newIdx]] = [items[newIdx], items[idx]]
    setLocalConfig({ ...localConfig, subMenus: { ...localConfig.subMenus, [parent]: items } })
  }

  function toggleSubItem(parent: SubMenuParent, itemId: SubMenuItemId): void {
    const isVisible = localConfig.subMenus[parent].includes(itemId as never)
    if (isVisible) {
      setLocalConfig({
        ...localConfig,
        subMenus: {
          ...localConfig.subMenus,
          [parent]: localConfig.subMenus[parent].filter((id) => id !== itemId)
        },
        hiddenSubItems: [...localConfig.hiddenSubItems, itemId]
      })
    } else {
      setLocalConfig({
        ...localConfig,
        subMenus: {
          ...localConfig.subMenus,
          [parent]: [...localConfig.subMenus[parent], itemId as never]
        },
        hiddenSubItems: localConfig.hiddenSubItems.filter((id) => id !== itemId)
      })
    }
  }

  function promote(parent: SubMenuParent, itemId: SubMenuItemId): void {
    setLocalConfig({
      ...localConfig,
      visibleItems: [...localConfig.visibleItems, itemId],
      promotedItems: [...localConfig.promotedItems, itemId],
      subMenus: {
        ...localConfig.subMenus,
        [parent]: localConfig.subMenus[parent].filter((id) => id !== itemId)
      }
    })
  }

  function demote(itemId: SubMenuItemId): void {
    const parent = getParentMenuId(itemId) as SubMenuParent
    setLocalConfig({
      ...localConfig,
      visibleItems: localConfig.visibleItems.filter((id) => id !== itemId),
      promotedItems: localConfig.promotedItems.filter((id) => id !== itemId),
      subMenus: {
        ...localConfig.subMenus,
        [parent]: [...localConfig.subMenus[parent], itemId as never]
      }
    })
  }

  const hiddenMenuItems = MENU_ITEMS_META.filter((meta) =>
    localConfig.hiddenItems.includes(meta.id)
  )

  return (
    <>
      <div className="text-base font-bold">
        {t('settings.customizeMenu.title', 'Customize Menu')}
      </div>
      <Divider />

      <div className="max-h-[420px] space-y-4 overflow-y-auto pr-1">
        {/* main menu order */}
        <div>
          <div className="pb-2 text-sm font-semibold text-neutral-400">
            {t('settings.customizeMenu.mainMenu', 'Main menu')}
          </div>

          {localConfig.visibleItems.map((itemId) => {
            const isSubItem = isSubMenuItem(itemId)
            return (
              <div
                key={itemId}
                className="flex items-center justify-between rounded px-2 py-1 hover:bg-neutral-800/60"
              >
                <span className="text-sm text-neutral-300">
                  {labelOf(itemId as MenuItemId | SubMenuItemId)}
                  {isSubItem ? (
                    <span className="pl-2 text-xs text-neutral-500">
                      {t('settings.customizeMenu.promoted', 'promoted')}
                    </span>
                  ) : null}
                </span>

                <div className="flex items-center space-x-1">
                  {isSubItem ? (
                    <div
                      className={iconButtonClass}
                      onClick={() => demote(itemId as SubMenuItemId)}
                      title={t('settings.customizeMenu.demote', 'Move back into submenu')}
                    >
                      <ArrowDownFromLineIcon size={14} />
                    </div>
                  ) : (
                    <div
                      className={iconButtonClass}
                      onClick={() => toggleVisible(itemId as MenuItemId)}
                      title={t('settings.customizeMenu.hide', 'Hide')}
                    >
                      {PROTECTED_ITEMS.includes(itemId as MenuItemId) ? (
                        <LockIcon size={14} />
                      ) : (
                        <EyeIcon size={14} />
                      )}
                    </div>
                  )}

                  <div
                    className={iconButtonClass}
                    onClick={() => moveVisible(itemId as MenuItemId | SubMenuItemId, 'up')}
                  >
                    <ChevronUpIcon size={14} />
                  </div>
                  <div
                    className={iconButtonClass}
                    onClick={() => moveVisible(itemId as MenuItemId | SubMenuItemId, 'down')}
                  >
                    <ChevronDownIcon size={14} />
                  </div>
                </div>
              </div>
            )
          })}

          {hiddenMenuItems.length > 0 && (
            <>
              <Divider style={{ margin: '8px 0' }} />
              <div className="pb-2 text-sm font-semibold text-neutral-400">
                {t('settings.customizeMenu.hidden', 'Hidden items')}
              </div>
              {hiddenMenuItems.map((meta) => (
                <div
                  key={meta.id}
                  className="flex items-center justify-between rounded px-2 py-1 hover:bg-neutral-800/60"
                >
                  <span className="text-sm text-neutral-500">{labelOf(meta.id)}</span>
                  <div
                    className={iconButtonClass}
                    onClick={() => toggleVisible(meta.id)}
                    title={t('settings.customizeMenu.show', 'Show')}
                  >
                    <EyeOffIcon size={14} />
                  </div>
                </div>
              ))}
            </>
          )}
        </div>

        {/* submenu order */}
        <div>
          <div className="pb-2 text-sm font-semibold text-neutral-400">
            {t('settings.customizeMenu.subMenus', 'Submenus')}
          </div>

          <Collapse
            size="small"
            items={SUB_MENU_PARENTS.map((parent) => ({
              key: parent,
              label: t(`menu.${parent}`, parent),
              children: (
                <div>
                  {localConfig.subMenus[parent].map((itemId) => (
                    <div
                      key={itemId}
                      className="flex items-center justify-between rounded px-1 py-1 hover:bg-neutral-800/60"
                    >
                      <span className="text-sm text-neutral-300">{labelOf(itemId)}</span>
                      <div className="flex items-center space-x-1">
                        <div
                          className={iconButtonClass}
                          onClick={() => toggleSubItem(parent, itemId)}
                          title={t('settings.customizeMenu.hide', 'Hide')}
                        >
                          <EyeIcon size={14} />
                        </div>
                        <div
                          className={iconButtonClass}
                          onClick={() => promote(parent, itemId)}
                          title={t('settings.customizeMenu.promote', 'Promote to main menu')}
                        >
                          <ArrowUpFromLineIcon size={14} />
                        </div>
                        <div
                          className={rowButtonClass}
                          onClick={() => moveSubItem(parent, itemId, 'up')}
                        >
                          <ChevronUpIcon size={14} />
                        </div>
                        <div
                          className={rowButtonClass}
                          onClick={() => moveSubItem(parent, itemId, 'down')}
                        >
                          <ChevronDownIcon size={14} />
                        </div>
                      </div>
                    </div>
                  ))}

                  {localConfig.hiddenSubItems
                    .filter((itemId) => getParentMenuId(itemId) === parent)
                    .map((itemId) => (
                      <div
                        key={itemId}
                        className="flex items-center justify-between rounded px-1 py-1 hover:bg-neutral-800/60"
                      >
                        <span className="text-sm text-neutral-500">{labelOf(itemId)}</span>
                        <div
                          className={iconButtonClass}
                          onClick={() => toggleSubItem(parent, itemId)}
                          title={t('settings.customizeMenu.show', 'Show')}
                        >
                          <EyeOffIcon size={14} />
                        </div>
                      </div>
                    ))}
                </div>
              )
            }))}
          />
        </div>

        <div className="flex space-x-2 pt-2">
          <Button type="primary" size="small" onClick={save}>
            {t('settings.customizeMenu.save', 'Save')}
          </Button>
          <Button size="small" onClick={reset} icon={<RotateCcwIcon size={14} />}>
            {t('settings.customizeMenu.reset', 'Reset')}
          </Button>
        </div>
      </div>
    </>
  )
}
