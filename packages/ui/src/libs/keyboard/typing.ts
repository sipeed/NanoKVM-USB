import { getLayoutById } from './layouts'

/**
 * 目标布局无法输入某些字符。
 *
 * 粘贴/登录助手必须在发送任何按键之前失败：部分发送会造成"看起来成功、
 * 实际内容错误"（例如密码被截断），比直接报错危险得多。
 */
export class LayoutMissingError extends Error {
  readonly count: number

  constructor(count: number) {
    super(`layout-missing:${count}`)
    this.name = 'LayoutMissingError'
    this.count = count
  }
}

/** 校验 text 中所有字符都能由 layoutId 布局输入，否则抛出 LayoutMissingError。 */
export function assertLayoutCanType(text: string, layoutId: string): void {
  const layout = getLayoutById(layoutId)

  let missing = 0
  for (const char of text) {
    if (!layout[char]) missing++
  }

  if (missing > 0) {
    throw new LayoutMissingError(missing)
  }
}
