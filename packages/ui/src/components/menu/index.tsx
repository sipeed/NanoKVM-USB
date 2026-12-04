import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Divider } from 'antd'
import clsx from 'clsx'
import { useAtomValue, useSetAtom } from 'jotai'
import { ArrowRightLeftIcon, ChevronRightIcon, GripVerticalIcon, XIcon } from 'lucide-react'
import Draggable from 'react-draggable'

import { deviceModalOpenAtom, menuConfigAtom, serialStateAtom } from '@/jotai/device.ts'
import type { MenuItemId, SubMenuItemId } from '@/libs/menu-config'
import { getSubMenuItemMeta, isSubMenuItem, SERIAL_REQUIRED_ITEMS } from '@/libs/menu-config'
import * as storage from '@/libs/storage'

import { Audio } from './audio'
import { Fullscreen } from './fullscreen'
import { Keyboard } from './keyboard'
import { Mouse } from './mouse'
import { PromotedSubMenuItem } from './promoted-items'
import { Recorder } from './recorder'
import { Screenshot } from './screenshot'
import { SerialPort } from './serial-port'
import { Settings } from './settings'
import { Video } from './video'

export const Menu = () => {
  const serialState = useAtomValue(serialStateAtom)
  const menuConfig = useAtomValue(menuConfigAtom)
  const setDeviceModalOpen = useSetAtom(deviceModalOpenAtom)

  const [isMenuOpen, setIsMenuOpen] = useState(true)
  const [orientation, setOrientation] = useState<'horizontal' | 'vertical'>(
    storage.getMenuOrientation()
  )
  const [menuBounds, setMenuBounds] = useState({ left: 0, right: 0, top: 0, bottom: 0 })

  const nodeRef = useRef<HTMLDivElement | null>(null)

  const handleResize = useCallback(() => {
    if (!nodeRef.current) return

    const elementRect = nodeRef.current.getBoundingClientRect()
    const width = (window.innerWidth - elementRect.width) / 2

    setMenuBounds({
      left: -width,
      top: -10,
      right: width,
      bottom: window.innerHeight - elementRect.height - 10
    })
  }, [])

  useEffect(() => {
    const isOpen = storage.getIsMenuOpen()
    setIsMenuOpen(isOpen)

    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
    }
  }, [handleResize])

  useEffect(() => {
    handleResize()
  }, [isMenuOpen, serialState, menuConfig, orientation, handleResize])

  function toggleMenu(): void {
    const isOpen = !isMenuOpen

    setIsMenuOpen(isOpen)
    storage.setIsMenuOpen(isOpen)
  }

  function toggleOrientation(): void {
    const newOrientation = orientation === 'horizontal' ? 'vertical' : 'horizontal'

    setOrientation(newOrientation)
    storage.setMenuOrientation(newOrientation)
  }

  function openDeviceModal(): void {
    setDeviceModalOpen(true)
  }

  // Map MenuItemId to its component. SerialPort is special: it stays in the menu
  // while disconnected so preview-only mode can reopen the device modal.
  function renderMenuItem(itemId: MenuItemId): ReactNode {
    switch (itemId) {
      case 'video':
        return <Video />
      case 'audio':
        return <Audio />
      case 'serialPort':
        // 浏览器不支持 Web Serial 时不显示误导性的"点击连接"入口（App 顶部已有提示）
        if (serialState === 'notSupported') return null
        return (
          <SerialPort connected={serialState === 'connected'} onOpenDeviceModal={openDeviceModal} />
        )
      case 'keyboard':
        return <Keyboard />
      case 'mouse':
        return <Mouse />
      case 'recorder':
        return <Recorder />
      case 'screenshot':
        return <Screenshot />
      case 'settings':
        return <Settings />
      case 'fullscreen':
        return <Fullscreen />
      default:
        return null
    }
  }

  // Build the list of rendered menu items with dividers between serial/non-serial groups
  function renderMenuItems(): ReactNode[] {
    const elements: ReactNode[] = []
    let lastRequiredSerial: boolean | null = null

    for (const itemId of menuConfig.visibleItems) {
      let requiresSerial: boolean
      let element: ReactNode

      if (isSubMenuItem(itemId)) {
        // Promoted submenu item
        const meta = getSubMenuItemMeta(itemId as SubMenuItemId)
        requiresSerial = meta?.requiresSerial ?? false

        if (requiresSerial && serialState !== 'connected') continue

        element = <PromotedSubMenuItem key={itemId} itemId={itemId as SubMenuItemId} />
      } else {
        const menuItemId = itemId as MenuItemId
        requiresSerial = SERIAL_REQUIRED_ITEMS.includes(menuItemId)

        if (requiresSerial && serialState !== 'connected') continue

        element = <div key={menuItemId}>{renderMenuItem(menuItemId)}</div>
      }

      // Add divider at serial/non-serial transitions
      if (lastRequiredSerial !== null && lastRequiredSerial !== requiresSerial) {
        const dividerType = orientation === 'horizontal' ? 'vertical' : 'horizontal'
        elements.push(
          <Divider
            key={`div-${itemId}`}
            orientation={dividerType}
            className={orientation === 'horizontal' ? 'px-0.5' : ''}
            style={orientation === 'vertical' ? { margin: '2px 0' } : undefined}
          />
        )
      }

      elements.push(element)
      lastRequiredSerial = requiresSerial
    }

    return elements
  }

  const isVertical = orientation === 'vertical'

  return (
    <Draggable
      nodeRef={nodeRef}
      bounds={menuBounds}
      handle="strong"
      positionOffset={{ x: '-50%', y: '0%' }}
    >
      <div
        ref={nodeRef}
        className="fixed top-[10px] left-1/2 z-[1000] -translate-x-1/2 transition-opacity duration-300"
      >
        {/* Menubar */}
        <div className="sticky top-[10px] flex w-full justify-center">
          <div
            className={clsx(
              'items-center justify-between rounded bg-neutral-800/70 px-2',
              isMenuOpen
                ? isVertical
                  ? 'flex flex-col space-y-1.5 py-2'
                  : 'flex h-[34px] space-x-1.5'
                : 'hidden'
            )}
          >
            <strong>
              <div className="flex h-[28px] cursor-move items-center justify-center text-neutral-400 select-none">
                <GripVerticalIcon size={18} />
              </div>
            </strong>
            <Divider
              orientation={isVertical ? 'horizontal' : 'vertical'}
              style={isVertical ? { margin: '2px 0' } : undefined}
            />

            {renderMenuItems()}

            <Divider
              orientation={isVertical ? 'horizontal' : 'vertical'}
              style={isVertical ? { margin: '2px 0' } : undefined}
            />

            <div
              className="flex h-[28px] w-[28px] cursor-pointer items-center justify-center rounded text-neutral-400 hover:bg-neutral-700/70 hover:text-white"
              onClick={toggleOrientation}
              title={isVertical ? 'Switch to horizontal' : 'Switch to vertical'}
            >
              <ArrowRightLeftIcon size={16} />
            </div>
            <div
              className="flex h-[28px] w-[28px] cursor-pointer items-center justify-center rounded text-white hover:bg-neutral-700/70"
              onClick={toggleMenu}
            >
              <XIcon size={18} />
            </div>
          </div>

          {/* Menubar expand button */}
          {!isMenuOpen && (
            <div className="flex items-center rounded-lg bg-neutral-800/50 p-1">
              <strong>
                <div className="flex size-[26px] cursor-move items-center justify-center text-neutral-400 select-none">
                  <GripVerticalIcon size={18} />
                </div>
              </strong>
              <Divider orientation="vertical" style={{ margin: '0 4px' }} />
              <div
                className="flex size-[26px] cursor-pointer items-center justify-center rounded text-neutral-400 hover:bg-neutral-700/70 hover:text-white"
                onClick={toggleMenu}
              >
                <ChevronRightIcon size={18} />
              </div>
            </div>
          )}
        </div>
      </div>
    </Draggable>
  )
}
