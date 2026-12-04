import { useState } from 'react'
import { Popover } from 'antd'
import { CameraIcon, CropIcon, MonitorIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { VideoElementGeometry } from '@/libs/screenshot/geometry'
import { clientPointToVideoSource } from '@/libs/screenshot/geometry'

type VideoLikeElement = HTMLVideoElement | HTMLCanvasElement

function getSourceSize(el: VideoLikeElement): { width: number; height: number } {
  if (el instanceof HTMLVideoElement) {
    return { width: el.videoWidth, height: el.videoHeight }
  }
  return { width: el.width, height: el.height }
}

function getGeometry(el: VideoLikeElement): VideoElementGeometry | null {
  const source = getSourceSize(el)
  if (!source.width || !source.height) return null

  const rect = el.getBoundingClientRect()
  const style = window.getComputedStyle(el)
  let transform: VideoElementGeometry['transform'] = null

  if (style.transform && style.transform !== 'none') {
    const matrix = new DOMMatrixReadOnly(style.transform)
    transform = { a: matrix.a, b: matrix.b, c: matrix.c, d: matrix.d, e: matrix.e, f: matrix.f }
  }

  return {
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
    clientWidth: el.clientWidth,
    clientHeight: el.clientHeight,
    transform,
    videoWidth: source.width,
    videoHeight: source.height
  }
}

export const Screenshot = () => {
  const { t } = useTranslation()
  const [, setIsSelecting] = useState(false)

  const captureFullScreen = async () => {
    const source = document.getElementById('video') as VideoLikeElement | null
    if (!source) return

    const size = getSourceSize(source)
    if (!size.width || !size.height) return

    const canvas = document.createElement('canvas')
    canvas.width = size.width
    canvas.height = size.height

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.drawImage(source, 0, 0)

    downloadImage(canvas)
  }

  const captureArea = () => {
    setIsSelecting(true)

    // Create overlay for selection
    const overlay = document.createElement('div')
    overlay.id = 'screenshot-overlay'
    overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      background: rgba(0, 0, 0, 0.3);
      cursor: crosshair;
      z-index: 10000;
    `

    // Selection box
    const selectionBox = document.createElement('div')
    selectionBox.style.cssText = `
      position: fixed;
      border: 2px dashed #fff;
      background: rgba(255, 255, 255, 0.1);
      pointer-events: none;
      display: none;
    `
    overlay.appendChild(selectionBox)

    // Instructions
    const instructions = document.createElement('div')
    instructions.style.cssText = `
      position: fixed;
      top: 20px;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(0, 0, 0, 0.8);
      color: white;
      padding: 10px 20px;
      border-radius: 8px;
      font-size: 14px;
      z-index: 10001;
    `
    instructions.textContent = t(
      'screenshot.dragToSelect',
      'Drag to select area. Press Escape to cancel.'
    )
    overlay.appendChild(instructions)

    document.body.appendChild(overlay)

    let startX = 0,
      startY = 0
    let isDrawing = false

    const handleMouseDown = (e: MouseEvent) => {
      startX = e.clientX
      startY = e.clientY
      isDrawing = true
      selectionBox.style.display = 'block'
      selectionBox.style.left = `${startX}px`
      selectionBox.style.top = `${startY}px`
      selectionBox.style.width = '0'
      selectionBox.style.height = '0'
    }

    const handleMouseMove = (e: MouseEvent) => {
      if (!isDrawing) return

      const currentX = e.clientX
      const currentY = e.clientY

      const left = Math.min(startX, currentX)
      const top = Math.min(startY, currentY)
      const width = Math.abs(currentX - startX)
      const height = Math.abs(currentY - startY)

      selectionBox.style.left = `${left}px`
      selectionBox.style.top = `${top}px`
      selectionBox.style.width = `${width}px`
      selectionBox.style.height = `${height}px`
    }

    const handleMouseUp = (e: MouseEvent) => {
      if (!isDrawing) return
      isDrawing = false

      const endX = e.clientX
      const endY = e.clientY

      // Get selection coordinates relative to video
      const left = Math.min(startX, endX)
      const top = Math.min(startY, endY)
      const width = Math.abs(endX - startX)
      const height = Math.abs(endY - startY)

      // Clean up
      cleanup()

      // Only capture if selection is at least 10x10 pixels
      if (width > 10 && height > 10) {
        captureSelectedArea(left, top, width, height)
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        cleanup()
      }
    }

    const cleanup = () => {
      overlay.removeEventListener('mousedown', handleMouseDown)
      overlay.removeEventListener('mousemove', handleMouseMove)
      overlay.removeEventListener('mouseup', handleMouseUp)
      document.removeEventListener('keydown', handleKeyDown)
      document.body.removeChild(overlay)
      setIsSelecting(false)
    }

    overlay.addEventListener('mousedown', handleMouseDown)
    overlay.addEventListener('mousemove', handleMouseMove)
    overlay.addEventListener('mouseup', handleMouseUp)
    document.addEventListener('keydown', handleKeyDown)
  }

  const captureSelectedArea = (
    screenLeft: number,
    screenTop: number,
    screenWidth: number,
    screenHeight: number
  ) => {
    const source = document.getElementById('video') as VideoLikeElement | null
    if (!source) return

    const geometry = getGeometry(source)
    if (!geometry) return

    // 两端点都夹到画面内：允许选区从黑边上开始/结束，但不会把黑边算进去
    const p1 = clientPointToVideoSource(geometry, screenLeft, screenTop, true)
    const p2 = clientPointToVideoSource(
      geometry,
      screenLeft + screenWidth,
      screenTop + screenHeight,
      true
    )
    if (!p1 || !p2) return

    const sourceLeft = Math.round(Math.min(p1.x, p2.x))
    const sourceTop = Math.round(Math.min(p1.y, p2.y))
    const sourceWidth = Math.round(Math.abs(p2.x - p1.x))
    const sourceHeight = Math.round(Math.abs(p2.y - p1.y))
    if (sourceWidth < 2 || sourceHeight < 2) return

    // Create canvas for cropped area
    const canvas = document.createElement('canvas')
    canvas.width = sourceWidth
    canvas.height = sourceHeight

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.drawImage(
      source,
      sourceLeft,
      sourceTop,
      sourceWidth,
      sourceHeight,
      0,
      0,
      sourceWidth,
      sourceHeight
    )

    downloadImage(canvas)
  }

  const downloadImage = async (canvas: HTMLCanvasElement) => {
    const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-')

    try {
      // Try using File System Access API for save dialog
      if ('showSaveFilePicker' in window) {
        const handle = await (window as any).showSaveFilePicker({
          suggestedName: `screenshot-${timestamp}.png`,
          types: [
            {
              description: 'PNG Image',
              accept: { 'image/png': ['.png'] }
            }
          ]
        })

        const writable = await handle.createWritable()
        const blob = await new Promise<Blob>((resolve) =>
          canvas.toBlob((b) => resolve(b!), 'image/png')
        )
        await writable.write(blob)
        await writable.close()
      } else {
        // Fallback to download link
        const link = document.createElement('a')
        link.download = `screenshot-${timestamp}.png`
        link.href = canvas.toDataURL('image/png')
        link.click()
      }
    } catch (err) {
      // User cancelled or error
      console.log(err)
    }
  }

  const content = (
    <div className="flex flex-col space-y-0.5">
      <div
        className="flex h-[32px] cursor-pointer items-center space-x-2 rounded px-3 text-neutral-300 hover:bg-neutral-700/50"
        onClick={captureFullScreen}
      >
        <MonitorIcon size={16} />
        <span>{t('screenshot.fullScreen', 'Full Screen')}</span>
      </div>
      <div
        className="flex h-[32px] cursor-pointer items-center space-x-2 rounded px-3 text-neutral-300 hover:bg-neutral-700/50"
        onClick={captureArea}
      >
        <CropIcon size={16} />
        <span>{t('screenshot.selectArea', 'Select Area')}</span>
      </div>
    </div>
  )

  return (
    <Popover content={content} placement="bottomLeft" trigger="click" arrow={false}>
      <div className="flex h-[28px] w-[28px] cursor-pointer items-center justify-center rounded text-neutral-300 hover:bg-neutral-700/70 hover:text-white">
        <CameraIcon size={18} />
      </div>
    </Popover>
  )
}
