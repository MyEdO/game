// Banc de la bataille de malepierre (MyEdO/game#5203) : deux bandes de quinze levées par la façade (`leverLaBande`,
// `leverLaBandeAdverse`) s'affrontent dans les ruines en cadence auto, graines 1, 2, 3 ; dit l'issue, la durée de la bataille, ses
// reprises de l'horloge et le plus grand nombre de reprises par `jouer`, sous `PLAFOND_DE_REPRISES`.
// Usage : npx tsx projets/malepierre/banc-bataille.ts
import { ok } from 'node:assert/strict';
import { reglerUnePreference } from '../../src/hote/preferences';
import { PLAFOND_DE_REPRISES } from '../../src/noyau';
import { livrerBataille } from './bataille';
import { leverLaBande, leverLaBandeAdverse, ouvrir, RICHESSE_DU_BANC } from './partie';

const EFFECTIF = 15;

reglerUnePreference(null, 'combat-cadence', 'auto');

for (const graine of [1, 2, 3]) {
  const o = ouvrir(graine, undefined, RICHESSE_DU_BANC);
  leverLaBande(o, EFFECTIF);
  const adversaire = leverLaBandeAdverse(o, EFFECTIF);
  try {
    let total = 0;
    let maximum = 0;
    const debut = performance.now();
    const issue = livrerBataille(o, adversaire, { surVidage: (reprises) => {
      total += reprises;
      maximum = Math.max(maximum, reprises);
    } });
    const duree = performance.now() - debut;
    ok(issue.issue !== 'impasse', `graine ${graine} en impasse`);
    ok(maximum < PLAFOND_DE_REPRISES, `graine ${graine}, maximum par jouer ${maximum}/${PLAFOND_DE_REPRISES}`);
    console.info(`[banc ruines 15 contre 15] graine ${graine} · ${issue.issue} · ${duree.toFixed(0)} ms · ${issue.pas.length} pas · ${total} reprises · maximum par jouer ${maximum}/${PLAFOND_DE_REPRISES}`);
  } finally {
    o.partie.fermer();
  }
}
