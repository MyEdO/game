// Fonction `limite` du mod `harnais` (#5573) : une session coupée par la limite d'usage écrit son point de reprise
// dans chaque suivi qu'elle lie, par `scripts/ops/session-limite.mjs` (geste `signaler` du suivi). Canal :
// `turn.complete` de la boucle principale ; les `classic.*` d'un mod `user` passent sous
// sec-default (`t("classic.*", … e.to(o, "append"))`, Claude Code 2.1.334). Sonde et design :
// https://github.com/MyEdO/game/issues/5573#issuecomment-7341550639
import type { EngineInterface, On } from 'claude-code'
import { appel, lire } from './ops'

async function signaler($: EngineInterface, args: string[]) {
  try {
    const lu = lire(await $.process.run(...appel($.plugin.root, 'session-limite', args)))
    $.ui.log(`harnais, session-limite.mjs : ${lu.ok ? JSON.stringify(lu.valeur) : lu.motif}`, { to: 'debug' })
  } catch (erreur) {
    $.ui.log(`harnais, session-limite.mjs : non lancé (${String(erreur)})`, { to: 'debug' })
  }
}

export function limite(on: On) {
  on('turn.complete', async ($, e, next) => {
    const suite = await next(e)
    if (e.agentId === undefined) await signaler($, ['--session', await $.session.id(), '--racine', await $.session.root()])
    return suite
  })
}
