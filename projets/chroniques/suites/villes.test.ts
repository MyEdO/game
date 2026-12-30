/** Les villes de Chroniques ont leurs établissements, les recrues leurs vivres : un lieu de taille 2 ou plus tient auberge
 *  et taverne, une ville aussi forgeron ; une compagnie de l'IA qui a mangé ses rations en rachète à la taverne du lieu où
 *  elle se tient, de sa bourse. MyEdO/game#5906 */
import { afterAll, describe, expect, it } from 'vitest';
import { exporterLaSauvegarde, lireSave } from '../../../src/noyau';
import { effectifDeLaCompagnie } from '../../../src/noyau/compagnies';
import { placeServiceMerchantId, placeServices } from '../../../src/noyau/worldMap';
import { bourseOf } from '../../../src/engine/bourse';
import { toBrass } from '../../../src/engine/money';
import { rationsDuSac } from '../../../src/engine/provisions';
import type { Jeu } from '../../../src/noyau/etat';
import type { Combatant } from '../../../src/engine/types';
import { ouvrirAuDepartRetenu } from '../../../src/hote/departsRetenus.testkit';
import { jouerLeTour, partie, recharger, sauver } from '../partie';

const DATE = '2026-01-01T00:00:00.000Z';
const o = ouvrirAuDepartRetenu(partie)(1);
afterAll(() => o.partie.fermer());

/** Les rations du sac d'un membre. */
const rations = (h: Combatant) => (h.items ?? []).filter((i) => i.trappingId === 'ration').length;

/** Le lieu où se tient la compagnie `id`, sa taverne et les rations de l'étal de cette taverne ; `null` hors d'un lieu à
 *  taverne. */
function taverneDe(s: Pick<Jeu, 'compagnies' | 'worldMap' | 'merchantStocks'>, id: string) {
  const position = s.compagnies.find((c) => c.id === id)?.position;
  const lieu = position && 'lieu' in position ? s.worldMap!.places.find((p) => p.id === position.lieu) : undefined;
  const taverne = lieu?.services?.find((sv) => sv.kind.id === 'taverne');
  if (!lieu || !taverne) return null;
  const etal = s.merchantStocks[placeServiceMerchantId({ lieu: lieu.id, etablissement: taverne.id })];
  return { lieu: lieu.id, stock: etal?.stock.find((l) => l.id === 'ration')?.qty };
}

/** Chaque membre d'une compagnie pilotée : sa compagnie, ses rations, sa bourse en sous de cuivre et la taverne de son
 *  lieu. */
const releve = (s: Jeu) => new Map(s.compagnies.filter((c) => c.pilotage).flatMap((c) => effectifDeLaCompagnie(s, c.id).map((h) => [h.id, {
  compagnie: c.id, rations: rations(h), bourse: toBrass(bourseOf(h)), taverne: taverneDe(s, c.id),
}] as const)));

describe('les villes de Chroniques et leurs établissements', () => {
  it('hors ses gisements, un lieu de taille 2 ou plus résout auberge et taverne, la taverne ouvrant la tavernière ; une ville de taille 3 ou plus, aussi le forgeron, le poste du Guet et le tableau d’annonces ; Altdorf, Grünburg et Ubersreik, leur chantier naval ; Altdorf, sa prison ; Nuln, sa guilde de chasseurs de primes ; Altdorf, Nuln et Ubersreik, leurs gangs ; l’auberge du Swollen Corpse, sa bande de hors-la-loi ; la Tour Noire, sa caserne ; le cercle du Reikwald, son campement ; un lieu à marché, sa halle', () => {
    const carte = o.partie.etat().worldMap!;
    const cat = o.partie.etat().catalogue;
    const attendu = (taille: number | undefined) => [...((taille ?? 0) >= 2 ? ['auberge', 'taverne'] : []), ...((taille ?? 0) >= 3 ? ['forgeron', 'poste-du-guet', 'tableau-d-annonces'] : [])];
    expect(carte.places.map((p) => [p.id, placeServices(p, undefined, cat).map((s) => s.kind).filter((k) => !k.startsWith('gisement'))]))
      .toEqual(carte.places.map((p) => [p.id, [...(p.market ? ['marche'] : []), ...attendu(p.taille), ...(['altdorf', 'grunburg', 'ubersreik'].includes(p.id) ? ['chantier'] : []), ...(p.id === 'altdorf' ? ['prison'] : []), ...(p.id === 'nuln' ? ['guilde-de-chasseurs-de-primes'] : []), ...({ altdorf: ['gang', 'gang'], nuln: ['gang'], ubersreik: ['gang', 'gang'] }[p.id as string] ?? []), ...({ 'swollen-corpse': ['bande-de-hors-la-loi'], 'tour-noire': ['caserne'], 'reikwald-circle': ['campement'] }[p.id as string] ?? [])]]));
    const taverne = placeServices(carte.places.find((p) => p.taille === 2)!, undefined, cat).find((s) => s.kind === 'taverne');
    expect(taverne?.merchantArchetype).toBe('taverniere');
  });

  it('un membre qui a mangé une ration, sa compagnie à l’ordre de se tenir, en rachète à la taverne de son lieu : rations au sac, bourse débitée, à l’étal de la taverne', () => {
    const save = sauver(o, DATE);
    const ontMange = new Set<string>();
    for (const c of save.data.compagnies.filter((x) => x.pilotage && taverneDe(save.data, x.id))) {
      for (const { heros } of c.reserve) if (rationsDuSac(heros)(1, []) !== null) ontMange.add(heros.id);
      save.data.tourDeCampagne!.ordres[c.id] = { verbe: 'tenir' };
    }
    const lue = lireSave(exporterLaSauvegarde(save), null);
    if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
    const rechargee = recharger(lue);
    try {
      const avant = releve(rechargee.partie.etat());
      jouerLeTour(rechargee);
      const rachats = [...releve(rechargee.partie.etat())].flatMap(([membre, a]) => {
        const p = avant.get(membre);
        return p && ontMange.has(membre) && a.rations > p.rations && a.bourse < p.bourse && a.taverne?.stock !== undefined
          && p.taverne?.lieu === a.taverne.lieu ? [{ membre, lieu: a.taverne.lieu }] : [];
      });
      expect(ontMange.size, 'des membres à une taverne ont mangé une ration de leur sac').toBeGreaterThan(0);
      expect(rachats, 'un membre qui a mangé rachète à la taverne de son lieu').not.toEqual([]);
    } finally {
      rechargee.partie.fermer();
    }
  }, 60_000);
});
