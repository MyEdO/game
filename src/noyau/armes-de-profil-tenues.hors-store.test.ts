/**
 * Les armes d'un profil sans objet savent leur main : la Blessure critique au bras fait lâcher ce que tient cette main, la
 * main perdue l'arme à deux mains. LDB 18 l.115, l.261
 */
import { describe, expect, it } from 'vitest';
import { composer } from '../data/schemas/catalogue/catalogue';
import { livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresDeBase, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { critiqueAuDe } from '../engine/critical.testkit';
import { armesDuProfil, synchroniserArmesDuProfil, weaponsFromTraits } from '../engine/creatureEquip';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { applyOps } from '../engine/ops';
import type { TraitInstance } from '../engine/statEntry';
import type { Combatant, HitLocation, Weapon } from '../engine/types';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { poser } from './combatDeTest.testkit';
import { applyCriticalToTarget} from './combat/critique';
import { armesDuCombattant } from './equipementDessine';
import { paireTenue } from '../engine/modificateursDAttaque';
import { croireLeCritique } from './combat/deroulementDesCritiques';

const SOURCE = { book: 'livre-de-base', page: 294 };
type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
const arme = (id: string, over: Partial<Objet> = {}): Objet => ({
  id, type: 'trappings', label: id, accord: 'feminin', categorie: 'melee', subType: { id: 'base' }, enc: 1, availability: 'commune', reach: 'Moyenne',
  localisation: null, pa: null, damage: { plusBF: true, flat: 4 }, qualities: [], price: { gold: 0, silver: 1, brass: 0 }, source: SOURCE, ...over,
});
const LAME = 'lame-de-profil';
const TARGE = 'targe-de-profil';
const GRANDE = 'grande-lame-de-profil';
const DEFENSIVE = 'griffe-de-profil';
const base = livreDe(catalogueDuBanc());
const { regles: _regles, ...documents } = base;
const CAT = composer({
  ...documents, 'trappings.json': [...(base['trappings.json'] ?? []), arme(LAME), arme(TARGE, { shield: true }), arme(GRANDE, { hands: 2 }), arme(DEFENSIVE, { qualities: [{ id: 'defensive' }] })],
}, { regles: {} });

/** Un ennemi armé des seuls Traits Arme `armes`, en combat ; `subir` lui inflige la Blessure critique que donne `de` au `lieu`. */
function ennemi(...armes: string[]) {
  const banc = ouvrirLeBanc({ catalogue: CAT, desFixes: true, cadence: 'manuel' });
  const traits: TraitInstance[] = armes.map((arg) => ({ id: 'arme', arg, value: 7 }));
  const e: Combatant = combattantDeTest({ id: 'e', camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST, pos: { x: 1, y: 0 }, wounds: blessuresDeBase(40), traits, weapons: weaponsFromTraits(traits, 'moyenne', CAT) });
  const h = combattantDeTest({ id: 'h', camp: 'groupe', porteurDeFiche: FICHE_DE_TEST, pos: { x: 0, y: 0 } });
  poser(banc, [h, e], 'h');
  const lu = () => banc.getState().battle!.combatants.find((c) => c.id === 'e')!;
  const subir = (lieu: HitLocation, de: number) => {
    applyCriticalToTarget(lu(), lieu, 0, [], banc.setState, { get: banc.getState, prerolled: critiqueAuDe(lu(), lieu, de, CAT) });
    draineEtapes(banc.getState, 50, (etape) => (etape.de ? undefined : 99));
  };
  return { banc, lu, subir, tenues: () => lu().weapons.map((w) => w.trappingId ?? w.builtinId) };
}

describe('la main que tient chaque arme d’un profil', () => {
  it('le bouclier est à la main secondaire quel que soit son rang, la principale reste implicite', () => {
    for (const ordre of [[LAME, TARGE], [TARGE, LAME]]) {
      const c = ennemi(...ordre).lu();
      expect(Object.fromEntries(c.weapons.map((w) => [w.trappingId, w.hand]))).toEqual({ [LAME]: undefined, [TARGE]: 'secondaire' });
      expect(paireTenue(c, CAT)).toBeUndefined();
      expect(armesDuCombattant(c, CAT).tenues.map((t) => [t.arme.trappingId, t.hand])).toContainEqual([TARGE, 'secondaire']);
    }
  });

  it('une seconde arme quelconque reste sans main', () => {
    expect(ennemi(LAME, LAME).lu().weapons.map((w) => w.hand)).toEqual([undefined, undefined]);
  });

  it('une arme à distance déjà tenue ne prend pas la main de l’arme de mêlée du profil', () => {
    const jet: Weapon = { uid: 'jet', label: 'Jet', type: 'distance', hand: 'main', qualities: [], damage: { plusBF: true, flat: 1 } };
    const [croc] = armesDuProfil([{ id: 'arme', arg: DEFENSIVE, value: 6 }], 'moyenne', CAT, [jet]);
    expect(croc.hand).toBeUndefined();
  });

  it('la main survit à la re-dérivation des armes du profil', () => {
    const c = ennemi(LAME, TARGE).lu();
    synchroniserArmesDuProfil(c, undefined, CAT);
    expect(c.weapons.find((w) => w.trappingId === TARGE)?.hand).toBe('secondaire');
  });

  it('le bras gauche touché lâche le bouclier, le droit la lame (LDB 18 l.115)', () => {
    const gauche = ennemi(LAME, TARGE);
    gauche.subir('brasG', 58);
    expect(gauche.tenues()).toEqual([LAME]);
    const droit = ennemi(LAME, TARGE);
    droit.subir('brasD', 58);
    expect(droit.tenues()).toEqual([TARGE]);
  });
});

describe('la main perdue d’un profil (LDB 18 l.261)', () => {
  it('l’arme à deux mains quitte ses mains, et n’y revient pas', () => {
    const e = ennemi(GRANDE);
    expect(e.tenues()).toEqual([GRANDE]);
    e.subir('brasG', 95);
    expect(e.lu().traumas?.some((t) => t.traumaId === 'main-bras-ampute'), 'prémisse : la main est perdue').toBe(true);
    expect(e.tenues()).toEqual(['mains-nues']);
    synchroniserArmesDuProfil(e.lu(), undefined, CAT);
    expect(e.tenues()).not.toContain(GRANDE);
  });

  it('la perte passagère et la perte illusoire la lui ôtent aussi (RM 48 l.403-405)', () => {
    const passagere = ennemi(GRANDE);
    applyOps(passagere.lu(), [{ op: 'amputer', sequels: ['main-bras-ampute'], passagere: true, durationDays: 1 }], { idNeuf: idsDeTest, now: 0, location: 'brasG', auteurId: null, catalogue: CAT });
    expect(passagere.tenues()).toEqual(['mains-nues']);
    const crue = ennemi(GRANDE);
    const perte = { label: 'Main', location: 'brasG', atteinte: 'main', ops: [{ op: 'maxWeaponHands', hands: 1 }] } as const;
    croireLeCritique(crue.banc.getState, crue.banc.setState, crue.lu(), 'brasG', { ...critiqueAuDe(crue.lu(), 'brasG', 58, CAT), ops: [], traumas: [perte], testFlow: undefined } as never,
      { sauf: [], mortelle: 'inconscient', sort: { defaultDurationRounds: 2 } } as never, []);
    expect(crue.tenues()).toEqual(['mains-nues']);
  });

  it('un objet tenu de la main perdue la quitte sur le coup, la lame reste', () => {
    const c = combattantDeTest({
      items: [LAME, TARGE].map((id) => ({ uid: id, label: id, trappingId: id, kind: 'melee' as const, enc: 1, qualities: [], equipped: true, damage: { plusBF: true as const, flat: 4 }, ...(id === TARGE ? { shield: true } : {}) })),
      loadouts: [{ id: 'actif', main: LAME, secondaire: TARGE }], activeLoadoutId: 'actif',
    });
    recomputeLoadout(c, CAT);
    expect(c.weapons.map((w) => w.uid), 'prémisse').toEqual([LAME, TARGE]);
    applyOps(c, [{ op: 'amputer', sequels: ['main-bras-ampute'] }], { idNeuf: idsDeTest, location: 'brasG', auteurId: null, catalogue: CAT });
    expect(c.weapons.map((w) => w.uid)).toEqual([LAME]);
  });

  it('l’arme à une main reste tenue', () => {
    const e = ennemi(LAME);
    e.subir('brasG', 95);
    expect(e.tenues()).toEqual([LAME]);
  });
});
