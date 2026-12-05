/** Les villes de Chroniques ont leurs établissements, les recrues leurs vivres : un lieu de taille 2 ou plus tient auberge
 *  et taverne, une ville aussi forgeron ; une compagnie de l'IA qui a mangé ses rations en rachète à la taverne du lieu où
 *  elle se tient, de sa bourse. MyEdO/game#5906 */
import { afterAll, describe, expect, it } from 'vitest';
import { effectifDeLaCompagnie } from '../../../src/noyau/compagnies';
import { placeServiceMerchantId, placeServices } from '../../../src/noyau/worldMap';
import { bourseOf } from '../../../src/engine/bourse';
import { toBrass } from '../../../src/engine/money';
import type { Jeu } from '../../../src/noyau/etat';
import type { Combatant } from '../../../src/engine/types';
import { jouerLeTour, ouvrir } from '../partie';

const o = ouvrir(1);
afterAll(() => o.partie.fermer());

/** Les rations du sac d'un membre. */
const rations = (h: Combatant) => (h.items ?? []).filter((i) => i.trappingId === 'ration').length;

/** Le lieu où se tient la compagnie `id`, sa taverne et les rations de l'étal de cette taverne ; `null` hors d'un lieu à
 *  taverne. */
function taverneDe(s: Jeu, id: string) {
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
  it('un lieu de taille 2 ou plus résout auberge et taverne, la taverne ouvrant la tavernière ; une ville de taille 3 ou plus, aussi le forgeron', () => {
    const carte = o.partie.etat().worldMap!;
    const cat = o.partie.etat().catalogue;
    const attendu = (taille: number | undefined) => [...((taille ?? 0) >= 2 ? ['auberge', 'taverne'] : []), ...((taille ?? 0) >= 3 ? ['forgeron'] : [])];
    expect(carte.places.map((p) => [p.id, placeServices(p, undefined, cat).map((s) => s.kind)]))
      .toEqual(carte.places.map((p) => [p.id, attendu(p.taille)]));
    const taverne = placeServices(carte.places.find((p) => p.taille === 2)!, undefined, cat).find((s) => s.kind === 'taverne');
    expect(taverne?.merchantArchetype).toBe('taverniere');
  });

  it('un membre qui a mangé une ration en rachète à la taverne de son lieu : rations au sac, bourse débitée, à l’étal de la taverne', () => {
    const ontMange = new Set<string>();
    const rachats: { tour: number; membre: string; lieu: string }[] = [];
    let avant = releve(o.partie.etat());
    for (let tour = 1; tour <= 20 && !rachats.length; tour++) {
      jouerLeTour(o);
      const apres = releve(o.partie.etat());
      for (const [membre, a] of apres) {
        const p = avant.get(membre);
        if (!p) continue;
        if (a.rations < p.rations) ontMange.add(membre);
        else if (ontMange.has(membre) && a.rations > p.rations && a.bourse < p.bourse && a.taverne?.stock !== undefined
          && p.taverne?.lieu === a.taverne.lieu) rachats.push({ tour, membre, lieu: a.taverne.lieu });
      }
      avant = apres;
    }
    expect(ontMange.size, 'des membres ont mangé des rations').toBeGreaterThan(0);
    expect(rachats, 'un membre qui a mangé rachète à la taverne de son lieu').not.toEqual([]);
  }, 60_000);
});
