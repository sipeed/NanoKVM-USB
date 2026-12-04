/**
 * 把鼠标/选区屏幕坐标换算成 <video>/<canvas> 的源像素坐标。
 *
 * 需要同时考虑：
 * - CSS transform（菜单里的视频缩放/旋转，transform-origin 为 center）
 * - object-fit: contain/scale-down 产生的黑边（窗口不是视频比例时）
 *
 * 纯函数实现，便于单元测试；不依赖 DOM。
 */
export type Matrix2D = {
  a: number
  b: number
  c: number
  d: number
  e: number
  f: number
}

export type VideoElementGeometry = {
  /** getBoundingClientRect()，即应用 CSS transform 之后的包围盒 */
  left: number
  top: number
  width: number
  height: number
  /** 未经 transform 的布局尺寸 */
  clientWidth: number
  clientHeight: number
  /** getComputedStyle(el).transform 对应的矩阵；'none' 传 null */
  transform: Matrix2D | null
  /** 源像素尺寸（video.videoWidth / canvas.width） */
  videoWidth: number
  videoHeight: number
}

export type Point = { x: number; y: number }

function invert(m: Matrix2D): Matrix2D | null {
  const det = m.a * m.d - m.b * m.c
  if (!Number.isFinite(det) || Math.abs(det) < 1e-12) return null

  return {
    a: m.d / det,
    b: -m.b / det,
    c: -m.c / det,
    d: m.a / det,
    e: (m.c * m.f - m.d * m.e) / det,
    f: (m.b * m.e - m.a * m.f) / det
  }
}

function apply(m: Matrix2D, p: Point): Point {
  return {
    x: m.a * p.x + m.c * p.y + m.e,
    y: m.b * p.x + m.d * p.y + m.f
  }
}

/** 由 client 坐标算出元素内未经 transform 的局部坐标（相对元素左上角）。 */
export function clientToLocal(geom: VideoElementGeometry, clientX: number, clientY: number): Point {
  const centerX = geom.left + geom.width / 2
  const centerY = geom.top + geom.height / 2
  const centered = { x: clientX - centerX, y: clientY - centerY }

  let local = centered
  if (geom.transform) {
    const inverse = invert(geom.transform)
    // 不可逆矩阵（理论上不会出现）时按无 transform 处理
    if (inverse) local = apply(inverse, centered)
  }

  return {
    x: local.x + geom.clientWidth / 2,
    y: local.y + geom.clientHeight / 2
  }
}

/** object-fit: contain/scale-down 时内容实际绘制的区域（元素局部坐标）。 */
export function getContentRect(geom: VideoElementGeometry): {
  left: number
  top: number
  width: number
  height: number
} {
  const { clientWidth, clientHeight, videoWidth, videoHeight } = geom
  const containScale = Math.min(clientWidth / videoWidth, clientHeight / videoHeight)
  // 与 CSS object-fit: scale-down 一致：不放大，只缩小
  const scale = Math.min(1, containScale)
  const width = videoWidth * scale
  const height = videoHeight * scale

  return {
    left: (clientWidth - width) / 2,
    top: (clientHeight - height) / 2,
    width,
    height
  }
}

/**
 * client 坐标 → 源视频像素坐标。
 *
 * clamp=false：落在画面（含黑边）之外返回 null，用于点击类交互；
 * clamp=true：夹到画面边缘，用于“选区端点”，避免在黑边上按下时整段选区失效。
 */
export function clientPointToVideoSource(
  geom: VideoElementGeometry,
  clientX: number,
  clientY: number,
  clamp = false
): Point | null {
  if (geom.videoWidth <= 0 || geom.videoHeight <= 0) return null
  if (geom.clientWidth <= 0 || geom.clientHeight <= 0) return null

  const local = clientToLocal(geom, clientX, clientY)
  const content = getContentRect(geom)

  let fx = (local.x - content.left) / content.width
  let fy = (local.y - content.top) / content.height

  if (clamp) {
    fx = Math.min(1, Math.max(0, fx))
    fy = Math.min(1, Math.max(0, fy))
  } else if (fx < 0 || fx > 1 || fy < 0 || fy > 1) {
    return null
  }

  return {
    x: fx * geom.videoWidth,
    y: fy * geom.videoHeight
  }
}
