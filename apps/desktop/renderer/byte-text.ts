const units = ['B', 'KB', 'MB', 'GB', 'TB']

/** 与系统文件管理器相近的显示：不足 10 时保留一位小数。 */
export const byteText = (bytes: number): string => {
  const level = Math.min(Math.floor(Math.log2(Math.max(bytes, 1)) / 10), units.length - 1)
  const value = bytes / 1024 ** level
  return `${level && value < 10 ? value.toFixed(1) : Math.round(value)} ${units[level]}`
}
