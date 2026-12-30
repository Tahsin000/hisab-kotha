export type Language = 'bn' | 'en'

const BANGLA_DIGITS = '০১২৩৪৫৬৭৮৯'
export const MAX_PAISA = 99_999_999_999 // just under 100 crore taka

export const toLatinDigits = (text: string) => text.replace(/[০-৯]/g, (d) => String(BANGLA_DIGITS.indexOf(d)))

/** Reads what a person typed into an amount field. Returns null when it is not a usable amount. */
export function parseAmount(text: string): number | null {
  const plain = toLatinDigits(text).replace(/[৳,\s]/g, '')
  const match = /^(\d+)(?:\.(\d{0,2}))?$/.exec(plain)
  if (!match) return null
  const paisa = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
  return paisa > 0 && paisa <= MAX_PAISA ? paisa : null
}

export function formatNumber(value: number, language: Language) {
  return value.toLocaleString(language === 'bn' ? 'bn-BD' : 'en-IN')
}

export function formatMoney(paisa: number, language: Language) {
  const fraction = paisa % 100 === 0 ? 0 : 2
  const digits = (Math.abs(paisa) / 100).toLocaleString(language === 'bn' ? 'bn-BD' : 'en-IN', {
    minimumFractionDigits: fraction,
    maximumFractionDigits: fraction,
  })
  return `${paisa < 0 ? '−' : ''}৳${digits}`
}

/** Plain text for an amount field, without grouping. */
export function amountToInput(paisa: number) {
  return paisa % 100 === 0 ? String(paisa / 100) : (paisa / 100).toFixed(2)
}
