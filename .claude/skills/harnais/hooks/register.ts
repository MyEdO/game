// Mod `harnais` (#2278) : un fichier par fonction, chacune enregistrée ici.
import type { Register } from 'claude-code'
import { suivi } from './suivi'
import { vigie } from './vigie'
import { codex } from './codex'
import { limite } from './limite'

export const register: Register = (on) => {
  suivi(on)
  vigie(on)
  codex(on)
  limite(on)
}
