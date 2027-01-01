/** Le socle des bancs de la porte commit-msg. */
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ICI = dirname(fileURLToPath(import.meta.url))
export const DRIVER = join(ICI, 'commit-msg.mjs')
