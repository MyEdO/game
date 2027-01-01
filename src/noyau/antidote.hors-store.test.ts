/**
 * L'ANTIDOTE D'UN POISON : une dose versée dans un solvant en fait l'antidote de ce poison (`verserLaDose`), que l'acte de
 * soin `remede` administre : il lève tout effet que ce poison a posé, différé compris, sur la voie retenue de son Test, en
 * combat comme hors combat.
 * Poisons et solvant de fixture. ZI 47 l.85, l.113-115 ; CRB 040 l.5
 */
import { imposerAuSoin, lancerLeSoin, reglerLeSoin, soinTenu, validerLeSoin } from './soin.testkit';
import { describe, expect, it } from 'vitest';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { attendUnPoison, estUnPoison } from '../engine/consumables';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById, itemFromTrappingRef } from '../engine/items/gabarit';
import { applyOps } from '../engine/ops';
import { opSansObjet } from '../engine/ops/sansObjet';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant, ItemInstance } from '../engine/types';
import { idDObjet } from '../data/schemas/catalogue/objets';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { testScene } from '../scenes/scene.testkit';
import { catalogueDuJeu5e, ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { gestesDeLObjet } from './gestesDeLObjet';
import { touchActors } from './combatOrParty';
import { idDuTest } from './testDeScene.testkit';
import { poserLInventaire } from '../engine/items/pose';

const source = { book: 'core-rulebook-5e', page: 183 } as const;
type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
const objet = (id: string, reste: Partial<Objet> = {}): Objet => ({
  id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null, qualities: [], availability: null, price: null, source, ...reste,
} as Objet);
const VIDE: Flow = { kind: 'sequence', etapes: [] };
const feuille = (...ops: GameOp[]): Flow => ({ kind: 'effet', effet: { type: 'ops', ops } });
const resistePuis = (echec: Flow): Flow => ({ kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'intermediaire', menace: 'poison' }, reussite: VIDE, echec });
const MALUS: GameOp = { op: 'charMod', characteristic: 'agilite', mod: -10 };

const SOLVANT = 'solvant-de-test';
const POISON = 'poison-de-test';
const AUTRE = 'autre-poison-de-test';
const LENT = 'poison-lent-de-test';
const ENDUIT = 'enduit-de-test';
const EAU = 'eau-de-test';
const VENIN = 'venin-de-test';
const FATIGUE = 'fatigue-de-test';
const SOMNIFERE = 'somnifere-de-test';
const etat = (id: string, value = 1): GameOp => ({ op: 'condition', id: { id }, value } as GameOp);
const POISONNEUR = { id: 'metier', spec: 'empoisonneur' } as const;

const CAT: Catalogue = (() => {
  const livre = livreDe(catalogueDuJeu5e());
  return catalogueDeTest({
    ...livre,
    'trappings.json': [...(livre['trappings.json'] ?? []),
      objet(POISON, { consumableDuration: { heures: 4 }, consumable: resistePuis(feuille(MALUS)) as Objet['consumable'] }),
      objet(AUTRE, { consumableDuration: { heures: 4 }, consumable: resistePuis(feuille(MALUS)) as Objet['consumable'] }),
      objet(LENT, { consumable: resistePuis(feuille({ op: 'delayed', afterMinutes: 10, forMinutes: 240, ops: [MALUS] })) as Objet['consumable'] }),
      objet(ENDUIT, { consumable: feuille({ op: 'augmentWeapon', onHitEffects: [{ trigger: 'onHit', on: 'victime', flow: resistePuis(feuille(MALUS)) }] } as GameOp) as Objet['consumable'] }),
      objet(VENIN, { consumable: resistePuis(feuille(etat('empoisonne', 2), etat('extenue'))) as Objet['consumable'] }),
      objet(FATIGUE, { consumable: resistePuis(feuille(etat('extenue', 2))) as Objet['consumable'] }),
      objet(SOMNIFERE, { consumable: feuille({ op: 'delayed', afterMinutes: 10, ops: [{ op: 'effetsDeclenches', effects: [{ trigger: 'onReveilDuDormeur', on: 'soi', flow: resistePuis(feuille(etat('extenue'))) }] }] } as GameOp) as Objet['consumable'] }),
      objet(EAU, { consumable: feuille({ op: 'heal', amount: 1 }) as Objet['consumable'] }),
      objet(SOLVANT, {
        specsSource: 'poisons',
        consumable: {
          kind: 'test', test: { skill: { id: 'guerison' }, difficulty: 'complexe', ou: [{ skill: POISONNEUR, difficulty: 'accessible' }], label: SOLVANT },
          reussite: feuille({ op: 'leverLEffetDurable', origine: { id: '$arg' }, sauf: [{ id: 'extenue' }] }), echec: VIDE,
        } as Objet['consumable'],
      }),
    ],
  });
})();
const resoudre = (id: string) => entreeDe('trappings', id, CAT);
const porte = (trappingId: string, uid: string): ItemInstance => ({ ...itemFromTrappingById(trappingId, idsDeTest, undefined, undefined, CAT)!, uid });
const antidoteDe = (spec: string, uid = 'antidote'): ItemInstance => ({ ...itemFromTrappingRef({ id: idDObjet(SOLVANT, CAT)!, spec }, idsDeTest, undefined, undefined, CAT)!, uid });

/** Un héros qui porte `items`, également versé en Soin et en Métier (Empoisonneur). */
const heros = (...items: ItemInstance[]): Combatant => combattantDeTest({
  id: 'h', label: 'H', camp: 'groupe', items,
  skills: [{ id: 'guerison', characteristic: 'intelligence', advances: 10 }, { ...POISONNEUR, characteristic: 'dexterite', advances: 10 }] as Combatant['skills'],
});
const bancDe = (h: Combatant): Banc => ouvrirLeBanc({ catalogue: CAT, etat: { party: [h] } });
const h = (banc: Banc) => banc.getState().party[0];
const malus = (c: Combatant) => (c.activeEffects ?? []).filter((e) => e.bonus === -10 && !e.enchantRef);
const pions = (c: Combatant, id: string): number => c.conditions.find((x) => x.id === id)?.value ?? 0;
/** Le contexte d'ops de l'objet `id`, ou d'aucune entité. */
const ctxDe = (id?: string) => ({ idNeuf: idsDeTest, auteurId: null, now: 0, catalogue: CAT, ...(id ? { source: { kind: 'objet' as const, id } } : {}) });
/** Le Test ouvert de scène tombe à `roll`. */
const jouerLeTest = (banc: Banc, roll: number): void => {
  banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
  banc.getState().jetImposerLeResultat('cascade', roll, idDuTest(banc.getState()));
  banc.getState().jetValider('cascade');
};
/** Le héros du banc boit `uid` et rate sa Résistance. */
const empoisonner = (banc: Banc, uid: string): void => { banc.actions.utiliserLObjet(uid); jouerLeTest(banc, 98); };

/** Le héros `h` s'administre l'objet `uid` par l'infirmerie, son Test imposé à `roll` ; rend le refus de l'ouvrir. */
const administrer = (banc: Banc, uid: string, roll: number) => {
  const g = banc.getState;
  const { refus } = ditParLeGeste(banc, () => banc.actions.ouvrirLeMedecin('h'));
  if (refus) return refus;
  reglerLeSoin(banc, 'acte', 'remede');
  reglerLeSoin(banc, 'fourniture', uid);
  lancerLeSoin(banc);
  imposerAuSoin(banc, roll);
  validerLeSoin(banc);
  g().fenetreFermer('infirmerie');
  return null;
};

describe('estUnPoison : un Test à menace de poison, au boire, sur la lame ou différé', () => {
  it('retient le poison bu et l’enduit d’arme, jamais un autre consommable ni le solvant', () => {
    expect([POISON, LENT, ENDUIT, SOMNIFERE, EAU, SOLVANT].map((id) => estUnPoison(resoudre(id), resoudre))).toEqual([true, true, true, true, false, false]);
  });
  it('le solvant attend son poison jusqu’à ce qu’une dose le spécialise', () => {
    expect([porte(SOLVANT, 's'), antidoteDe(POISON), porte(POISON, 'p')].map((i) => attendUnPoison(i, resoudre))).toEqual([true, false, false]);
  });
});

describe('verserLaDose (ZI 47 l.113)', () => {
  it('offre chaque dose portée ; la dose et le solvant partent, l’antidote de ce poison naît', () => {
    const banc = bancDe(heros(porte(SOLVANT, 's'), porte(POISON, 'p'), porte(EAU, 'e'), porte(ENDUIT, 'l')));
    const verser = gestesDeLObjet(banc.getState(), 'h', 's')!.verser!;
    expect(verser.refus).toBeNull();
    expect(verser.choix.map((c) => c.geste)).toEqual([{ verbe: 'verserLaDose', args: ['s', 'p'] }, { verbe: 'verserLaDose', args: ['s', 'l'] }]);
    expect(ditParLeGeste(banc, () => banc.actions.verserLaDose('s', 'p')).refus).toBeNull();
    expect(banc.getState().journal.slice(-1)[0]).toMatchObject({ sorte: 'geste', acteur: { id: 'h' }, geste: { verbe: 'verser', objet: { id: POISON }, dans: { id: SOLVANT } } });
    expect(h(banc).items!.map((i) => [i.trappingId, i.spec])).toEqual([[EAU, undefined], [ENDUIT, undefined], [SOLVANT, POISON]]);
  });

  it('sans dose, le geste est offert refusé et le verbe le dit', () => {
    const banc = bancDe(heros(porte(SOLVANT, 's'), porte(EAU, 'e')));
    const refus = { motif: 'versementSansDose', objet: SOLVANT } as never;
    expect(gestesDeLObjet(banc.getState(), 'h', 's')!.verser).toEqual({ refus, choix: [] });
    expect(ditParLeGeste(banc, () => banc.actions.verserLaDose('s', 'e'))).toEqual({ journal: [], refus: refus });
    expect(h(banc).items).toHaveLength(2);
  });

  it('le porteur Inconscient ne verse rien (LDB 16 l.113 ; #7580)', () => {
    const banc = bancDe({ ...heros(porte(SOLVANT, 's'), porte(POISON, 'p')), conditions: [{ id: 'inconscient', value: 1 }] });
    const refus = { motif: 'unableToAct' } as never;
    expect(gestesDeLObjet(banc.getState(), 'h', 's')!.verser!.refus).toEqual(refus);
    expect(ditParLeGeste(banc, () => banc.actions.verserLaDose('s', 'p'))).toEqual({ journal: [], refus });
  });

  it('sans solvant, ou dans un antidote déjà fait, le verbe refuse et rien ne part', () => {
    const banc = bancDe(heros(porte(EAU, 'e'), porte(POISON, 'p'), antidoteDe(AUTRE)));
    for (const uid of ['e', 'antidote']) {
      expect(gestesDeLObjet(banc.getState(), 'h', uid)!.verser).toBeNull();
      const objetDit = h(banc).items!.find((i) => i.uid === uid)!.label;
      expect(ditParLeGeste(banc, () => banc.actions.verserLaDose(uid, 'p'))).toEqual({ journal: [], refus: { motif: 'versementSansSolvant', objet: objetDit } });
    }
    expect(h(banc).items).toHaveLength(3);
  });

  it('le solvant nu ne se boit pas : sans poison versé, il ne lève rien', () => {
    const banc = bancDe(heros(porte(SOLVANT, 's')));
    banc.actions.utiliserLObjet('s');
    expect(banc.getState().refus?.raison).toEqual({ motif: 'objetNonConsommable', objet: SOLVANT });
    expect(h(banc).items).toHaveLength(1);
  });
});

describe('l’antidote à l’infirmerie', () => {
  it('lève l’effet de son poison à la réussite, et lui seul', () => {
    const banc = bancDe(heros(porte(POISON, 'p'), porte(AUTRE, 'a'), antidoteDe(POISON)));
    empoisonner(banc, 'p');
    empoisonner(banc, 'a');
    expect(malus(h(banc)).map((e) => e.source)).toEqual([{ kind: 'objet', id: POISON }, { kind: 'objet', id: AUTRE }]);
    expect(administrer(banc, 'antidote', 5)).toBeNull();
    expect(malus(h(banc)).map((e) => e.source?.id)).toEqual([AUTRE]);
  });

  it('lève les États que son poison a posés, leur sortie comprise, et laisse ceux d’un autre et l’Exténué (CRB 040 l.7 ; CRB 042 l.95)', () => {
    const banc = bancDe(heros(porte(VENIN, 'p'), antidoteDe(VENIN)));
    applyOps(h(banc), [etat('empoisonne')], ctxDe(AUTRE));
    empoisonner(banc, 'p');
    expect([pions(h(banc), 'empoisonne'), pions(h(banc), 'extenue')]).toEqual([3, 1]);
    administrer(banc, 'antidote', 5);
    expect([pions(h(banc), 'empoisonne'), pions(h(banc), 'extenue')]).toEqual([1, 1]);
  });

  it('l’échec du Test ne lève rien, l’antidote est pris', () => {
    const banc = bancDe(heros(porte(POISON, 'p'), antidoteDe(POISON)));
    empoisonner(banc, 'p');
    administrer(banc, 'antidote', 98);
    expect(malus(h(banc))).toHaveLength(1);
    expect(h(banc).items).toHaveLength(0);
  });

  it.each([
    ['qui ne laisse que l’Exténué (CRB 042 l.95)', FATIGUE, FATIGUE],
    ['qu’un autre poison a fait', POISON, AUTRE],
  ])('un antidote %s ne s’offre pas : l’infirmerie se refuse, l’antidote reste', (_cas, bu, contre) => {
    const banc = bancDe(heros(porte(bu, 'p'), antidoteDe(contre)));
    empoisonner(banc, 'p');
    expect(administrer(banc, 'antidote', 5)).toMatchObject({ motif: 'rienASoigner' });
    expect(h(banc).items).toHaveLength(1);
  });

  it('l’antidote ne se boit pas sans son Test : l’objet renvoie à l’infirmerie, et le verbe le refuse', () => {
    const banc = bancDe(heros(porte(POISON, 'p'), antidoteDe(POISON)));
    empoisonner(banc, 'p');
    expect(gestesDeLObjet(banc.getState(), 'h', 'antidote')!.utiliser).toEqual({ geste: { verbe: 'ouvrirLeMedecin', args: [] }, refus: null, depece: false });
    expect(ditParLeGeste(banc, () => banc.actions.utiliserLObjet('antidote')).refus).not.toBeNull();
    expect(h(banc).items).toHaveLength(1);
  });

  it('un poison différé garde son origine : refusé avant son déclenchement, levé après', () => {
    const banc = bancDe(heros(porte(LENT, 'p'), antidoteDe(LENT)));
    empoisonner(banc, 'p');
    expect(administrer(banc, 'antidote', 5), 'rien à lever encore').not.toBeNull();
    banc.getState().avancerLeTemps(10);
    expect(malus(h(banc)).map((e) => e.source)).toEqual([{ kind: 'objet', id: LENT }]);
    administrer(banc, 'antidote', 5);
    expect(malus(h(banc))).toEqual([]);
  });
});

describe('les voies du Test de l’antidote, chacune à sa Difficulté (CRB 040 l.5)', () => {
  const soin = (banc: Banc) => { const ph = soinTenu(banc.getState())!; return [ph.mode, ph.test, ph.difficulty]; };

  it('à l’infirmerie : la plus sûre est présélectionnée, le joueur retient l’autre', () => {
    const banc = bancDe(heros(porte(POISON, 'p'), antidoteDe(POISON)));
    empoisonner(banc, 'p');
    banc.actions.ouvrirLeMedecin('h');
    reglerLeSoin(banc, 'acte', 'remede');
    reglerLeSoin(banc, 'fourniture', 'antidote');
    expect(soin(banc)).toEqual(['remede', 'metier-empoisonneur', 'accessible']);
    reglerLeSoin(banc, 'test', 'guerison');
    expect(soin(banc)).toEqual(['remede', 'guerison', 'complexe']);
  });

  it('en combat : le soigneur administre l’antidote de son patient par la voie retenue, et lève l’effet', () => {
    const banc = ouvrirLeBanc({ catalogue: CAT });
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.skills = heros().skills;
    poserLInventaire(H, [antidoteDe(POISON)]);
    applyOps(H, [MALUS], { idNeuf: idsDeTest, auteurId: null, label: POISON, source: { kind: 'objet', id: POISON }, defaultUntilTime: 99_999, now: 0, catalogue: CAT });
    banc.setState(touchActors(banc.getState()));
    const soigne = () => banc.getState().battle!.combatants.find((x) => x.id === H.id)!;
    banc.setState({ battle: { ...banc.getState().battle!, action: 'soins' } });
    banc.getState().ouvrirLaGuerison(H.id);
    expect(soin(banc)).toEqual(['remede', 'metier-empoisonneur', 'accessible']);
    lancerLeSoin(banc);
    imposerAuSoin(banc, 5);
    expect(malus(soigne())).toHaveLength(1);
    validerLeSoin(banc);
    expect(malus(soigne())).toEqual([]);
    expect([soigne().items, banc.getState().battle!.acted]).toEqual([[], true]);
  });
});

describe('leverLEffetDurable par l’origine', () => {
  const lever = (id: string): GameOp => ({ op: 'leverLEffetDurable', origine: { id } });
  it('laisse l’enduit de l’arme du porteur, posé par le même poison', () => {
    const c = combattantDeTest({ id: 'h', camp: 'groupe', activeEffects: [
      { label: 'Lame', bonus: 0, duration: { scale: 'permanent' }, source: { kind: 'objet', id: POISON }, enchantRef: { itemUid: 'x', enchantId: 'y' } },
    ] });
    expect(opSansObjet(c, lever(POISON), { catalogue: CAT })).toEqual({ op: 'leverLEffetDurable', origine: POISON });
    applyOps(c, [lever(POISON)], { idNeuf: idsDeTest, auteurId: null, catalogue: CAT });
    expect(c.activeEffects).toHaveLength(1);
  });
  const nu = () => combattantDeTest({ id: 'h', camp: 'groupe' });
  it('retire les pions du poison par la sortie de leur État : le dernier Empoisonné laisse son Exténué', () => {
    const c = nu();
    applyOps(c, [etat('empoisonne', 2)], ctxDe(VENIN));
    applyOps(c, [lever(VENIN)], ctxDe());
    expect(c.conditions.map((x) => [x.id, x.value])).toEqual([['extenue', 1]]);
  });
  it('un pion qu’un verrou tient reste', () => {
    const c = nu();
    applyOps(c, [{ ...etat('empoisonne'), unlockBy: 'medicalAid' } as GameOp], ctxDe(VENIN));
    expect(opSansObjet(c, lever(VENIN), { catalogue: CAT })).toEqual({ op: 'leverLEffetDurable', origine: VENIN });
  });
  it('un État non cumulable partagé avec une autre cause reste, le même que pose le seul poison part', () => {
    const [seul, partage, avant] = [nu(), nu(), nu()];
    for (const c of [seul, partage]) applyOps(c, [etat('inconscient')], ctxDe(VENIN));
    applyOps(partage, [etat('inconscient')], ctxDe());
    applyOps(avant, [etat('inconscient')], ctxDe());
    applyOps(avant, [etat('inconscient')], ctxDe(VENIN));
    for (const c of [seul, partage, avant]) applyOps(c, [lever(VENIN)], ctxDe());
    expect([seul, partage, avant].map((c) => pions(c, 'inconscient'))).toEqual([0, 1, 1]);
  });
  it('l’État que pose un État dû au seul poison part avec lui, celui d’un État à deux causes reste', () => {
    const [seul, porteur, partage, apres] = [nu(), nu(), nu(), nu()];
    applyOps(partage, [etat('sonne')], ctxDe());
    for (const c of [seul, porteur, partage, apres]) {
      applyOps(c, [c === porteur ? { ...etat('sonne', 2), carried: true, durationHours: 1 } as GameOp : etat('sonne', 2)], ctxDe(VENIN));
      if (c === apres) applyOps(c, [etat('sonne')], ctxDe());
      applyOps(c, [etat('inconscient')], { ...ctxDe(), source: { kind: 'etat', id: 'sonne' } });
      applyOps(c, [lever(VENIN)], ctxDe());
    }
    expect([seul, porteur, partage, apres].map((c) => pions(c, 'inconscient'))).toEqual([0, 0, 1, 1]);
  });
  it('la provenance ne change ni le retrait naturel, ni le cumul d’une pose à durée', () => {
    const [sansSource, avecSource] = [undefined, VENIN].map((id) => {
      const c = nu();
      applyOps(c, [etat('sonne', 2)], ctxDe(id));
      applyOps(c, [{ op: 'condition', id: { id: 'sonne' }, value: 1, durationRounds: 3 } as GameOp], ctxDe());
      const suites = c.conditions.flatMap((x) => (x.pionsLies ?? []).filter((p) => p.roundsLeft != null));
      applyOps(c, [{ op: 'removeCondition', id: { id: 'sonne' }, value: 2 } as GameOp], ctxDe());
      return { suites, etats: c.conditions.map(({ pionsLies: _lies, ...reste }) => reste) };
    });
    expect(avecSource).toEqual(sansSource);
  });
  it('dit la fin de l’effet levé, et le mode nommé son absence', () => {
    const c = combattantDeTest({ id: 'h', camp: 'groupe', activeEffects: [
      { label: POISON, bonus: -10, characteristic: 'agilite', duration: { scale: 'permanent' }, source: { kind: 'objet', id: POISON } },
    ] });
    const dit = applyOps(c, [lever(POISON)], { idNeuf: idsDeTest, auteurId: null, catalogue: CAT });
    expect(dit).toMatchObject([{ sorte: 'fait', fait: { genre: 'effet', valeur: -1, effetActif: { entite: { kind: 'objet', id: POISON } } } }]);
    expect(opSansObjet(c, { op: 'leverLEffetDurable', effet: 'accuse-de-sorcellerie' }, { catalogue: CAT })).toEqual({ op: 'leverLEffetDurable', effet: 'accuse-de-sorcellerie' });
  });
});
