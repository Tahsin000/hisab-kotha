export const tidyName = (name: string) => name.normalize('NFC').replace(/\s+/g, ' ').trim()
/** Two names with the same key are the same thing, whatever the spacing or capitals. */
export const nameKey = (name: string) => tidyName(name).toLowerCase()
