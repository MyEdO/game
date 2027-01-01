/** Ce que la vue d'un siège doit dire de la partie de l'hôte, pour les suites de Malepierre en ligne. MyEdO/game#6358 */
import { expect } from 'vitest';
import { combattantEnVue } from '../../../src/noyau';
import { instantaneDeLaCoop } from '../../../src/noyau/coop';
import { type Jeu } from '../../../src/noyau/etat';
import { quiTientLaMain, siegesRequis } from '../../../src/noyau/netOwnership';
import { siegeDe } from '../../../src/noyau/sieges';
import type { PartieAuGroupe } from '../../../src/hote/partie';

type PartieVue = ReturnType<PartieAuGroupe['partie']['etat']>;

/** `a` et `b` sont-ils le même état, au refus près : le geste joué entre eux n'a rien fait ? */
export const pareils = (a: Jeu, b: Jeu): boolean => (Object.keys(b) as (keyof Jeu)[]).every((k) => k === 'refus' || a[k] === b[k]);

/** Les tables de `vue` qui ont pour clé un id de `caches`, hors des sièges de chacun et des noms déjà vus. */
const tablesDeCaches = (vue: PartieVue, caches: ReadonlySet<string>): string[] => {
  const chemins = (v: unknown, ici: string): string[] => (v && typeof v === 'object' ? Object.entries(v).flatMap(([cle, x]) => [...(caches.has(cle) ? [ici] : []), ...chemins(x, `${ici}.${cle}`)]) : []);
  // La scène, la campagne et la carte ne se recopient pas : aucune table par combattant n'y vit.
  const { net: { ownership: _sieges, ...net }, personnesVues: _noms, ...reste } = instantaneDeLaCoop({ ...vue, scene: null, campaignDoc: null, worldMap: null }) as unknown as Jeu;
  return chemins({ net, ...reste }, '');
};

/** `vue` dit-elle à son siège ce que `s` dit à l'hôte de la main et du quorum, et rien de l'étape d'un caché que sa sorte ? */
export function fidele(s: Jeu, vue: PartieVue): void {
  const main = quiTientLaMain(s);
  expect([quiTientLaMain(vue), siegesRequis(vue), main && main !== '*' ? siegeDe(vue, main) : main]).toEqual([main, siegesRequis(s), main && main !== '*' ? siegeDe(s, main) : main]);
  expect(vue.battle!.combatants.map((c) => siegeDe(vue, c.id)), 'chaque combattant garde son siège').toEqual(s.battle!.combatants.map((c) => siegeDe(s, c.id)));
  expect(vue.reperesDuJournal, 'chaque entrée du journal a son repère').toHaveLength(vue.journal.length);
  const caches = new Set(vue.battle!.combatants.filter((c) => !combattantEnVue(vue, c)).map((c) => c.id));
  expect(tablesDeCaches(vue, caches), 'aucune table par combattant ne nomme un caché').toEqual([]);
  for (const e of vue.pendingCascade?.participants ?? []) if (e.actorId && caches.has(e.actorId) && !e.groupOwner) expect(Object.keys(e).sort()).toEqual(['actorId', 'id', 'kind', 'label']);
  expect([vue.battle!.stances, vue.actorMove?.id, vue.actorAim?.fromId, vue.actorAoe?.casterId].filter((x) => typeof x === 'string' && caches.has(x))).toEqual([]);
}
