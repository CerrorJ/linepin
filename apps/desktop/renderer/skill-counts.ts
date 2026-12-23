/** 安装数来自公开目录，只作参考；用紧凑写法避免暗示精确。 */
export const installCount = (
  installs: number,
  language: string,
  t: (text: string) => string,
): string =>
  t('N 次安装').replace(
    'N',
    new Intl.NumberFormat(language, { notation: 'compact', maximumFractionDigits: 1 }).format(
      installs,
    ),
  )
