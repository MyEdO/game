/**
 * Garde de donnée : une créature qui porte un sort d'un Domaine réservé (`onlyGroups`) sans appartenir à ses groupes
 * (`groupsFor`), ou des sorts de plusieurs Domaines skavens, trace son écart à sa source (`source.note`, réf LRCC 23).
 * LRCC 23 l.15, l.19. MyEdO/game#5884
 */
import { describe, expect, it } from 'vitest';
import { collectionDuCatalogue, entreeDe } from './schemas/catalogue/catalogue';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { domaineOuvertAuxGroupes, groupsFor } from '../engine/groups';

describe('sorts des Domaines réservés', () => {
  const cat = catalogueDuProcessus();
  it('une créature qui porte un sort d’un Domaine réservé hors de ses groupes, ou plusieurs Domaines skavens, trace son écart à sa source', () => {
    const enEcart = collectionDuCatalogue('creatures', cat).filter((c) => {
      const groupes = groupsFor({ creature: c, speciesId: c.appearance?.species }, cat);
      const reserves = c.spells.flatMap((id) => {
        const domaine = entreeDe('domains', entreeDe('spells', id, cat)?.domainId?.id, cat);
        return domaine?.onlyGroups ? [domaine] : [];
      });
      const horsGroupe = reserves.some((d) => !domaineOuvertAuxGroupes(d.id, groupes, cat));
      const skavens = new Set(reserves.filter((d) => d.onlyGroups!.includes('skaven')).map((d) => d.id));
      return horsGroupe || skavens.size > 1;
    });
    expect(enEcart.length, 'les fiches du guide de Frenchy mesurées par MyEdO/game#5884').toBeGreaterThan(0);
    expect(enEcart.filter((c) => !c.source.note?.includes('LRCC 23 l.')).map((c) => c.id)).toEqual([]);
  });
});
