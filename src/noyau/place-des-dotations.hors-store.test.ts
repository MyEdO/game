/** La place d'une possession de départ : ce que la dotation dit dans un contenant y naît, ce qu'elle dit sur une bête la
 *  rejoint à son semis. LDB 06 l.238-252 ; LDB 08 l.1099 */
import { describe, expect, it } from 'vitest';
import { catalogueAvecDotations } from '../data/schemas/catalogue/dotationsDeTest.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { ficheDeHerosSchema, partDeLaFiche } from '../data/schemas/grammaire/ficheDeHeros';
import { FICHE_DE_HEROS_DE_TEST } from '../data/schemas/grammaire/ficheDeHeros.testkit';
import { listeDeDotations, trappingRefSchema } from '../data/schemas/grammaire/reference';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { rationCount } from '../engine/provisions';
import type { Combatant, ItemInstance } from '../engine/types';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { ficheDeHerosDuBrouillon } from './creation/ficheDuBrouillon';
import { brouillonAuxJets } from './creation/remplir.testkit';
import { seedStartingPossessions } from './possessionsFlow';
import { remettreEtPorter } from './remiseDObjets';
import { newDraft, withCareer, withSpecies } from './creation/tiragesDuBrouillon';

const cat = catalogueDuBanc();
const BESACE = { place: { id: 'besace' } } as const;
const AU_CHEVAL = { place: { type: 'creature', id: 'cheval-de-monte' } } as const;

type DotationsDeClasse = NonNullable<Parameters<typeof catalogueAvecDotations>[2]['classe']>;

/** Un Artiste humain doté des seules dotations `classe`. */
const dote = (classe: DotationsDeClasse): { h: Combatant; catalogue: typeof cat } => {
  const catalogue = catalogueAvecDotations(cat, 'artiste', { classe, niveau: [] });
  return { h: createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'artiste', label: 'H', seed: 7 }, catalogue), catalogue };
};
/** Chaque objet, le contenant où il est, et s'il est porté. */
const places = (items: readonly ItemInstance[] = []) =>
  items.map((i) => [i.trappingId, items.find((x) => x.uid === i.inside)?.trappingId ?? null, !!i.equipped]);

describe('une dotation dite dans un contenant (LDB 06 l.238-252)', () => {
  it('chaque unité naît dans le contenant, sans se porter ; ce que rien ne range reste sur le héros', () => {
    const { h, catalogue } = dote([{ id: 'vetements' }, { id: 'dague' }, { id: 'besace' }, { id: 'ration', ...BESACE }, { id: 'bougie', count: { fixed: 2 }, ...BESACE }, { id: 'capuchon', ...BESACE }]);
    expect(places(h.items)).toEqual([['vetements', null, true], ['dague', null, false], ['besace', null, true], ['ration', 'besace', false], ['bougie', 'besace', false], ['bougie', 'besace', false], ['capuchon', 'besace', false]]);
    expect(rationCount(h, catalogue)).toBe(1);
  });

  it('de deux besaces, la dernière nommée reçoit l’objet ; ce qui n’y tient plus reste sur le héros', () => {
    const { h } = dote([{ id: 'besace' }, { id: 'corde', ...BESACE }, { id: 'besace' }, { id: 'corde', count: { fixed: 3 }, ...BESACE }]);
    const [premiere, seconde] = h.items!.filter((i) => i.trappingId === 'besace').map((i) => i.uid);
    expect(h.items!.filter((i) => i.trappingId === 'corde').map((i) => i.inside)).toEqual([premiere, seconde, seconde, undefined]);
  });

  it('remise à un héros, elle va dans son contenant, même quand un autre a plus de place, et un vêtement rangé ne se porte pas', () => {
    const { h, catalogue } = dote([{ id: 'sac-a-dos' }, { id: 'besace' }]);
    const recu = remettreEtPorter(h, [{ ref: { id: 'ration', ...BESACE } }, { ref: { id: 'cape', ...BESACE } }, { ref: { id: 'bougie' } }], idsDeTest, catalogue);
    expect(places(recu.items)).toEqual([['sac-a-dos', null, true], ['besace', null, true], ['ration', 'besace', false], ['cape', 'besace', false], ['bougie', 'sac-a-dos', false]]);
  });

  it('la fiche écrite d’un héros la garde', () => {
    const fiche = { ...FICHE_DE_HEROS_DE_TEST, trappings: [{ id: 'besace' }, { id: 'ration', ...BESACE }] };
    const { trappings } = partDeLaFiche(parserSousCatalogue(ficheDeHerosSchema, fiche, cat).data!);
    expect(trappings).toEqual([{ id: 'besace', qte: 1 }, { id: 'ration', place: { id: 'besace' }, qte: 1 }]);
  });

  it('la fiche d’un brouillon la reprend du héros qu’il bâtit', () => {
    const catalogue = catalogueAvecDotations(cat, 'artiste', { classe: [{ id: 'dague' }, { id: 'besace' }, { id: 'bougie', count: { fixed: 2 }, ...BESACE }], niveau: [] });
    const brouillon = brouillonAuxJets(withCareer(withSpecies(newDraft(4242, catalogue), 'humains-reiklander'), 'artiste'), 'presentation', catalogue);
    expect(ficheDeHerosDuBrouillon(brouillon, undefined, catalogue).trappings.filter((t) => 'id' in t && t.id !== 'bourse'))
      .toEqual([{ id: 'besace' }, { id: 'dague' }, { id: 'bougie', ...BESACE, count: { fixed: 2 } }]);
  });
});

describe('une dotation dite sur une bête (LDB 08 l.1099)', () => {
  const semer = (dotations: DotationsDeClasse) => {
    const { h, catalogue } = dote(dotations);
    const banc = ouvrirLeBanc({ catalogue });
    banc.setState({ party: [h], possessions: [], battle: null });
    seedStartingPossessions(banc.getState, banc.setState, banc.getState().party);
    const { party: [heros], possessions } = banc.getState();
    return { avant: places(h.items), heros: places(heros.items), betes: possessions.map((p) => places(p.items)) };
  };

  it('quitte le sac du héros pour la bête de son nom, une par bête', () => {
    const { avant, heros, betes } = semer([{ id: 'dague' }, { id: 'mule', type: 'creature' }, { id: 'cheval-de-monte', type: 'creature', count: { fixed: 2 } }, { id: 'selle-et-harnais', count: { fixed: 1 }, ...AU_CHEVAL }, { id: 'selle-et-harnais', ...AU_CHEVAL }]);
    expect(avant.map(([id]) => id)).toEqual(['dague', 'selle-et-harnais', 'selle-et-harnais']);
    expect([heros, betes]).toEqual([[['dague', null, false]], [[], [['selle-et-harnais', null, false]], [['selle-et-harnais', null, false]]]]);
  });

  it('les fontes de la bête emportent leur contenu ; une selle que rien ne dit sur la bête reste au héros', () => {
    const { heros, betes } = semer([{ id: 'cheval-de-monte', type: 'creature' }, { id: 'selle-et-harnais' }, { id: 'fontes-de-selle', ...AU_CHEVAL }, { id: 'ration', place: { id: 'fontes-de-selle' } }]);
    expect([heros, betes]).toEqual([[['selle-et-harnais', null, false]], [[['fontes-de-selle', null, false], ['ration', 'fontes-de-selle', false]]]]);
  });
});

it.each([
  ['un contenant nommé avant', [{ id: 'besace' }, { id: 'ration', ...BESACE }], true],
  ['une branche d’un « 1 parmi », rangée', [{ id: 'besace' }, { pick: 1, of: [{ id: 'capuchon', ...BESACE }, { id: 'masque' }] }], true],
  ['un lot, sa bête avant sa selle', [{ pick: 1, of: [{ lot: [{ id: 'cheval-de-monte', type: 'creature' }, { id: 'selle-et-harnais', ...AU_CHEVAL }] }, { id: 'dague' }] }], true],
  ['un contenant absent', [{ id: 'sac-a-dos' }, { id: 'ration', ...BESACE }], false],
  ['un contenant nommé après', [{ id: 'ration', ...BESACE }, { id: 'besace' }], false],
  ['une autre bête', [{ id: 'mule', type: 'creature' }, { id: 'selle-et-harnais', ...AU_CHEVAL }], false],
  ['la bête d’une autre branche', [{ pick: 1, of: [{ id: 'cheval-de-monte', type: 'creature' }, { id: 'selle-et-harnais', ...AU_CHEVAL }] }], false],
  ['un objet qui ne contient rien', [{ id: 'dague' }, { id: 'ration', place: { id: 'dague' } }], false],
])('la place dite par une liste de dotations : %s', (_, liste, admise) => {
  expect(parserSousCatalogue(listeDeDotations(trappingRefSchema), liste, cat).success).toBe(admise);
});
