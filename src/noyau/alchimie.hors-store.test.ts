/**
 * L'alchimie en interlude (MyEdO/game#7701) : l'alchimiste choisit son produit, le réussit, le reçoit et le vend ; la Haute
 * Alchimie demande Seconde vue, la substance ordinaire puis ses DR. VDM 21 l.13-123
 */
import { emptyScene } from './monde/sceneNeuve';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { avanceEtapeCascade, poseSurDeNonTombe } from './cascade.testkit';
import { campaignStart, MINUTES_PER_DAY } from '../engine/clock';
import { cleDuTravail } from '../engine/repair';
import { orderCatalog } from '../engine/activities';
import { constaterLesMisesHorsDeCombat } from './combat/finDeCombat';
import { applyEffects } from './effets/effets';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { setDesFixes } from '../engine/fixedDie';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { passiveMods } from '../engine/trauma';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { toBrass } from '../engine/money';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { garanti } from '../lib/garanti';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import type { AxeDe } from './choixDesFenetres';
import { validerLeLotDeDes } from './cargaison.testkit';
import { refusDeCommande } from './verdictsDInterlude/commande';
import { avecLaPosition } from './compagnies';
import { carteEcrite } from './worldMap';
import {
  confirmerLeTestDuFlow,
  expertDeTest,
  pratiquer,
  tirerSansEffet,
  type Composee,
  activiteOuverte,
  issueDActivite,
  idDeLActivite,
} from './interlude.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';

const [VILLE, BOURG] = ['ville', 'bourg'].map(lieuDeTest);
const ORDINAIRE = 'alchimie-ordinaire';
const HAUTE = 'haute-alchimie';
const VENDRE = 'trouver-un-client';

const objet = (id: string, qty = 1): ItemInstance => ({ ...garanti(itemFromTrappingById(id, idsDeTest), id, 'objet'), qty });
const alchimiste = (talents: string[] = [], items: ItemInstance[] = [objet('laboratoire-alchimique')]): Combatant =>
  withBourseMoney({
    ...combattantDeTest({ id: 'A', label: 'A', camp: 'groupe', skills: [{ id: 'metier', spec: 'alchimiste', characteristic: 'dexterite', advances: 20 }], items }),
    talents: talents.map((id) => ({ talentId: id, times: 1 })),
  }, { gold: 50, silver: 0, brass: 0 }, idsDeTest);

/** Un interlude de quatre semaines du héros au lieu `ici`, une ville et son marché ou un bourg. */
function monter(h: Combatant, ici = VILLE, catalogue?: Catalogue): Banc {
  const banc = ouvrirLeBanc({ graine: 7701, desFixes: true, ...(catalogue ? { catalogue } : {}), etat: { party: [h] } });
  const lieu = (id: typeof VILLE, taille: number) => ({ id, label: id, pos: { x: 0, y: 0 }, scene: { id }, taille, richesse: 3, services: [{ kind: { id: 'marche' }, label: 'Marché' }, { kind: { id: 'guilde' }, label: 'Guilde' }] });
  banc.setState((s) => ({ worldMap: { id: 'w', label: 'W', routes: [], places: [lieu(VILLE, 4), lieu(BOURG, 2)] }, ...avecLaPosition(s, { lieu: ici }), screen: 'interlude' }) as never);
  banc.actions.ouvrirLInterlude(4);
  tirerSansEffet(banc.getState);
  return banc;
}
const lui = (banc: Banc) => banc.getState().party[0];
const brass = (banc: Banc) => toBrass(bourseOf(lui(banc)));
const reste = (banc: Banc) => banc.getState().interlude!.perHero.A.left;
const quantite = (banc: Banc, id: string) => (lui(banc).items ?? []).filter((i) => i.trappingId === id).reduce((n, i) => n + (i.qty ?? 1), 0);
const reglage = (banc: Banc, axe: AxeDe<'interlude'>) => (reglageDuChoixDeFenetre(banc.getState(), 'interlude', axe, 'A').valeurs ?? []).map((v) => ({ valeur: v.valeur, refus: v.refus?.motif ?? null }));
const refusDEntrer = (banc: Banc, def: string) => reglage(banc, 'activite').find((v) => v.valeur === def)?.refus;
/** La séance de `def`, son Test posé au DR `dr` ; rend la Difficulté de ce Test. */
function seance(banc: Banc, def: string, dr: number, c: Composee = {}) {
  pratiquer(banc.getState, 'A', def, c);
  const difficulte = activiteOuverte(banc.getState())?.difficulty;
  banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
  banc.setState((s) => issueDActivite(s, { roll: dr >= 0 ? 1 : 92, success: verdictFixe(dr >= 0), sl: drFixe(dr) }));
  banc.actions.jetValider('cascade');
  return difficulte;
}

beforeEach(() => setDesFixes(true));
afterEach(() => setDesFixes(false));

describe('l’alchimie ordinaire (VDM 21 l.13-60)', () => {
  it('le produit choisi se paie, se réussit, se reçoit, puis se vend à son prix', () => {
    const banc = monter(alchimiste());
    const [avant, avantReste] = [brass(banc), reste(banc)];
    expect(seance(banc, ORDINAIRE, 0, { options: ['produit|poudreAmelioree'] })).toBe('intermediaire');
    expect([avant - brass(banc), quantite(banc, 'tonnelet-de-poudre-noire-amelioree'), avantReste - reste(banc)]).toEqual([48, 1, 1]);
    const paye = brass(banc);
    const { uid } = lui(banc).items!.find((i) => i.trappingId === 'tonnelet-de-poudre-noire-amelioree')!;
    pratiquer(banc.getState, 'A', VENDRE, { itemUid: uid });
    expect(testOuvert(banc.getState())).toMatchObject({ sujet: { skill: { id: 'ragot' } }, difficulty: 'complexe' });
    banc.actions.jetLancer('cascade', idDuTest(banc.getState()));
    banc.actions.jetImposerLeResultat('cascade', 5, idDuTest(banc.getState()));
    banc.actions.jetValider('cascade');
    expect([brass(banc) - paye, quantite(banc, 'tonnelet-de-poudre-noire-amelioree')]).toEqual([480, 0]);
  });

  it.each([[0, 12], [1, 12], [2, 13], [4, 14], [9, 14]])('à %i DR, douze vessies de gaz en font %i', (dr, n) => {
    const banc = monter(alchimiste());
    seance(banc, ORDINAIRE, dr, { options: ['produit|vessies'] });
    expect(quantite(banc, 'vessie-de-gaz-porteur')).toBe(n);
  });

  it('un échec coûte les matériaux et ne rend rien', () => {
    const banc = monter(alchimiste());
    const avant = brass(banc);
    seance(banc, ORDINAIRE, -1, { options: ['produit|savon'] });
    expect([avant - brass(banc), quantite(banc, 'savon')]).toEqual([96, 0]);
  });

  it.each<[string, Combatant, string | null | undefined]>([
    ['sans laboratoire', alchimiste([], []), 'refusee'],
    ['par Concocter', alchimiste(['concocter'], []), null],
    ['par le laboratoire portatif', alchimiste([], [objet('laboratoire-alchimique-portatif')]), null],
  ])('%s', (_cas, h, attendu) => {
    const refus = refusDEntrer(monter(h), ORDINAIRE);
    if (attendu === null) expect(refus).toBeNull(); else expect(refus).not.toBeNull();
  });
});

describe('trouver un client (VDM 21 l.62-84)', () => {
  it('hors d’une ville, seul l’argent se vend', () => {
    const banc = monter(alchimiste([], [objet('demi-kilo-d-argent'), objet('teinture-verte-ou-jaune', 120), objet('epee')]), BOURG);
    banc.actions.fenetreChoisir('interlude', 'activite', VENDRE, 'A');
    const offerts = reglage(banc, 'objet').filter((v) => v.refus === null).map((v) => lui(banc).items!.find((i) => i.uid === v.valeur)?.trappingId);
    expect(offerts).toEqual(['demi-kilo-d-argent']);
  });
});

describe('la Haute Alchimie (VDM 21 l.111-123)', () => {
  it('demande Seconde vue, en plus du laboratoire', () => {
    expect(refusDEntrer(monter(alchimiste()), HAUTE)).not.toBeNull();
    expect(refusDEntrer(monter(alchimiste(['seconde-vue'], [])), HAUTE)).not.toBeNull();
    expect(refusDEntrer(monter(alchimiste(['seconde-vue'])), HAUTE)).toBeNull();
  });

  it('la substance ordinaire réussie ouvre le Test étendu ; à 20 DR le produit est fait, ses matériaux payés une fois', () => {
    const banc = monter(alchimiste(['seconde-vue']));
    const avant = brass(banc);
    expect(seance(banc, HAUTE, 6, { options: ['produit|poudreDeLeonardo'] })).toBe('intermediaire');
    expect(lui(banc).ouvrages).toMatchObject([{ activite: HAUTE, fait: 0, cible: 20 }]);
    expect(seance(banc, HAUTE, 12)).toBe('complexe');
    expect([lui(banc).ouvrages?.[0].fait, quantite(banc, 'poudre-alchimique-de-leonardo')]).toEqual([12, 0]);
    seance(banc, HAUTE, 8);
    expect([lui(banc).ouvrages ?? [], quantite(banc, 'poudre-alchimique-de-leonardo'), avant - brass(banc)]).toEqual([[], 12, 36]);
  });

  it('la substance ordinaire manquée se refait', () => {
    const banc = monter(alchimiste(['seconde-vue']));
    seance(banc, HAUTE, -1, { options: ['produit|prisme'] });
    expect(seance(banc, HAUTE, 3)).toBe('intermediaire');
    expect(seance(banc, HAUTE, 3)).toBe('difficile');
  });
});

describe('le brassage d’une potion (VDM 75 l.234-326)', () => {
  const [BRASSER, POTION, CINQUIEME, LABO] = ['brasser-une-potion', 'potion-de-test', 'cinquieme', 'laboratoire-alchimique'];
  const reel = catalogueDuBanc();
  const net = <T,>(x: T): T => structuredClone(x);
  const regle = net(garanti(entreeDe('regles', 'brassage-de-potion', reel), 'brassage-de-potion', 'fiche'));
  const { voies } = garanti(regle.brassage, regle.id, 'brassage');
  const modele = net(garanti(entreeDe('trappings', 'l-ami-debauche', reel), 'l-ami-debauche', 'potion'));
  const potion = (id: string, brassage: object) => ({ ...modele, id, label: id, fabrication: { brassage: { instabilite: 'mineure', ingredients: { gold: 3, silver: 0, brass: 0 }, dr: 0, jours: 1, ...brassage } } });
  const CAT = catalogueAvec({
    'trappings.json': [potion(POTION, {}), potion('potion-longue', { dr: -2, jours: 66 })],
    'regles.json': [{ ...regle, brassage: { ...regle.brassage, voies: [...voies, { ...voies.find((v) => v.id === 'herboristerie'), id: CINQUIEME, label: 'Cinquième', skill: { id: 'intimidation' }, objets: ['corde'], perduAuFeu: { id: 'corde' } }] } }],
  } as never, { regles: { 'magie-vdm-incantation': true } }); // ids de fixture hors de l'index des ids (`catalogueAvec`)
  const SAVOIRS = [['focalisation', 'aqshy'], ['metier', 'alchimiste'], ['metier', 'herboriste'], ['metier', 'apothicaire'], ['intimidation', undefined]] as const;
  const PAR_VOIE = { magie: 0, alchimie: 1, herboristerie: 2, apothicaire: 3, [CINQUIEME]: 4 } as Record<string, number>;
  const sac = (id: string, champs: Partial<ItemInstance> = {}, spec?: string): ItemInstance => ({ ...garanti(itemFromTrappingById(id, idsDeTest, undefined, undefined, CAT), id, 'objet'), ...(spec === undefined ? {} : { spec }), ...champs });
  const RECETTES = [POTION, 'potion-longue'].map((p) => () => sac('recette-de-potion', {}, p));
  const MATERIEL = () => [sac(LABO), sac('pilon-et-mortier'), sac('marmite'), sac('corde'), ...RECETTES.map((f) => f())];
  const brasseur = (voie: string, items: ItemInstance[] = MATERIEL(), talents: string[] = []): Combatant => {
    const [id, spec] = SAVOIRS[PAR_VOIE[voie]];
    return withBourseMoney({
      ...combattantDeTest({ id: 'A', label: 'A', camp: 'groupe', skills: [{ id, ...(spec ? { spec } : {}), characteristic: 'dexterite', advances: 20 }], items }), talents: talents.map((x) => ({ talentId: x, times: 1 })),
    }, { gold: 50, silver: 0, brass: 0 }, idsDeTest);
  };
  /** Brasse par le geste du siège, pose l'issue du Test, puis chaque dé qui s'ouvre à `faces`, le dernier répété. */
  const brasser = (banc: Banc, { roll = 2, dr = 1, reussi = dr >= 0 }: { roll?: number; dr?: number; reussi?: boolean }, faces: number[] = [4], c: Composee = {}) => {
    pratiquer(banc.getState, 'A', BRASSER, { ouvrage: POTION, ...c });
    const refuses = (['activite', 'ouvrage', 'ajouterLOption', 'pratiquer'] as const).flatMap((axe) => (reglageDuChoixDeFenetre(banc.getState(), 'interlude', axe, 'A', CAT).valeurs ?? []).filter((v) => v.refus && [BRASSER, POTION, true].includes(v.valeur as never)).map((v) => v.refus));
    const { difficulty } = garanti(activiteOuverte(banc.getState()) ?? undefined, JSON.stringify(refuses), 'brassage ouvert');
    banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
    banc.setState((s) => issueDActivite(s, { roll, success: verdictFixe(reussi), sl: drFixe(dr) }));
    banc.actions.jetValider('cascade');
    for (let i = 0; i < 12 && banc.getState().pendingCascade; i++) {
      const face = faces[Math.min(i, faces.length - 1)];
      avanceEtapeCascade(banc.getState, (etape) => (etape.target != null && !etape.result ? face : poseSurDeNonTombe(face)(etape)));
    }
    return difficulty;
  };
  const banc = (h: Combatant, ici = VILLE) => monter(h, ici, CAT);
  const doses = (b: Banc, id = POTION) => (lui(b).items ?? []).find((i) => i.trappingId === id);
  const refus = (b: Banc, axe: AxeDe<'interlude'>, valeur: unknown) => reglageDuChoixDeFenetre(b.getState(), 'interlude', axe, 'A', CAT).valeurs?.find((v) => v.valeur === valeur)?.refus?.motif ?? null;

  it.each(Object.keys(PAR_VOIE))('par la voie %s : 1d10 doses datées de leur DR et de leur voie, les ingrédients payés, l’Activité prise', (voie) => {
    const b = banc(brasseur(voie));
    const [avant, activites] = [brass(b), reste(b)];
    brasser(b, { dr: 3 });
    expect(doses(b)).toMatchObject({ qty: 4, preparee: { dr: 3, voie } });
    expect([avant - brass(b), activites - reste(b), lui(b).ouvrages ?? []]).toEqual([(voie === 'magie' ? 3 : 6) * 240, 1, []]);
  });

  it('un Critique double les doses, un échec n’en rend aucune', () => {
    const [critique, rate] = [banc(brasseur('alchimie')), banc(brasseur('alchimie'))];
    brasser(critique, { roll: 11, dr: 2 });
    brasser(rate, { roll: 87, dr: -2 });
    expect([doses(critique)?.qty, doses(rate)]).toEqual([8, undefined]);
  });

  /** Une Maladresse à `-dr` DR, son dé de table à `face`, puis les dés de la rangée ; rend le héros. */
  const catastrophe = (voie: string, face: number, dr = 0, des: number[] = [4]) => {
    const b = banc(brasseur(voie));
    brasser(b, { roll: 88, dr: -dr, reussi: false }, [face, ...des]);
    return { b, h: lui(b), labo: lui(b).items!.find((i) => i.trappingId === LABO) };
  };
  it('Avariée : 1d10 doses gâtées ; En fumée : rien', () => {
    expect(doses(catastrophe('alchimie', 1).b)).toMatchObject({ qty: 4, etat: { id: 'avarie' } });
    expect(doses(catastrophe('alchimie', 4).b)).toBeUndefined();
  });
  it.each([[5, 'verre-brise'], [8, 'abime'], [9, 'tres-abime'], [10, 'brule']])('à %i, le laboratoire est %s', (face, etat) => {
    expect(catastrophe('alchimie', face).labo).toMatchObject({ etat: { id: etat } });
  });
  it('11 et plus, atteint par les degrés d’échec : le laboratoire est détruit', () => {
    const { labo, h } = catastrophe('alchimie', 9, 3);
    expect([labo === undefined || labo.destroyed === true, h.wounds.current < h.wounds.max]).toEqual([true, true]);
  });
  it('sans laboratoire, le verre ne se brise pas, le feu prend la marmite et une explosion blesse de moitié', () => {
    expect(catastrophe('herboristerie', 5).labo?.etat).toBeUndefined();
    const feu = catastrophe('herboristerie', 10);
    expect([feu.labo?.etat, feu.h.items!.some((i) => i.trappingId === 'marmite' && !i.destroyed), feu.h.items!.some((i) => i.trappingId === LABO)]).toEqual([undefined, false, true]);
    const perdues = (voie: string) => { const { h } = catastrophe(voie, 8, 0, [10]); return h.wounds.max - h.wounds.current; };
    expect(perdues('alchimie')).toBeGreaterThan(perdues('herboristerie'));
  });
  it('Migraines : la Résistance ratée empoisonne', () => {
    const { h, labo } = catastrophe('alchimie', 6, 0, [99]);
    expect([h.conditions.map((c) => c.id), labo?.etat]).toEqual([['empoisonne'], undefined]);
  });
  it('Brûlures acides : des Blessures, puis une cicatrice, qu’un soin dans l’heure évite', () => {
    const [nue, soignee] = [catastrophe('alchimie', 7, 0, [10]).b, catastrophe('alchimie', 7, 0, [10]).b];
    expect(lui(nue).wounds.current).toBeLessThan(lui(nue).wounds.max);
    applyEffects(soignee.getState, soignee.setState, [{ type: 'ops', on: 'heros', ops: [{ op: 'heal', amount: 1 }] }]);
    constaterLesMisesHorsDeCombat(soignee.getState, soignee.setState);
    for (const b of [nue, soignee]) b.actions.avancerLHorloge(61);
    expect([nue, soignee].map((b) => (lui(b).traumas ?? []).length)).toEqual([1, 0]);
  });

  it('les ingrédients : ceux du héros d’abord, refusés gâtés ou récoltés sans l’herboristerie ; achetés, la ville seule les vend', () => {
    const lot = (champs: Partial<ItemInstance>) => sac('ingredients-de-potion', champs, POTION);
    const essai = (voie: string, champs: { sauvage?: true; jours?: number }, ici = VILLE) => {
      const { jours, ...marque } = champs;
      const b = banc(brasseur(voie, [...MATERIEL(), lot({ ...marque, ...(jours === undefined ? {} : { preparee: { le: campaignStart(CAT) - jours * MINUTES_PER_DAY } }) })]), ici);
      const avant = brass(b);
      b.actions.fenetreChoisir('interlude', 'activite', BRASSER, 'A');
      b.actions.fenetreChoisir('interlude', 'ouvrage', POTION, 'A');
      const siens = refus(b, 'ajouterLOption', 'ingredients|siens');
      if (siens === null) brasser(b, {});
      return { siens, paye: avant - brass(b), reste: quantite(b, 'ingredients-de-potion') };
    };
    const j = (jours: number) => ({ jours });
    expect(essai('magie', j(1))).toEqual({ siens: null, paye: 0, reste: 0 });
    expect([essai('magie', j(400)).siens, essai('alchimie', j(300)).siens, essai('alchimie', { sauvage: true }).siens, essai('magie', { sauvage: true }).siens]).toEqual(['objetManquant', null, 'objetManquant', null]);
    const bourg = banc(brasseur('herboristerie'), BOURG);
    bourg.actions.fenetreChoisir('interlude', 'activite', BRASSER, 'A');
    expect([refus(bourg, 'ouvrage', POTION), refus(bourg, 'ajouterLOption', 'ingredients|achetes')]).toEqual(['objetManquant', null]);
  });

  it('le DR de la potion, Seconde vue et le Défaut du laboratoire s’ajoutent au Test ; trois Activités au plus', () => {
    const b = banc(brasseur('magie', [sac(LABO, { qualities: [{ id: 'peu-fiable' }] }), ...RECETTES.map((f) => f())], ['seconde-vue']));
    const activites = reste(b);
    pratiquer(b.getState, 'A', BRASSER, { ouvrage: 'potion-longue' });
    const etapes = b.getState().pendingCascade!.participants;
    expect(etapes.flatMap((e) => e.modsDR ?? []).map((l) => l.dr)).toEqual([-2, 1, -1]);
    expect(activites - reste(b)).toBe(2);
  });

  it('sans recette, sans laboratoire ou sans Compétence, il ne brasse pas', () => {
    const motif = (h: Combatant, ici = VILLE) => { const b = banc(h, ici); b.actions.fenetreChoisir('interlude', 'activite', BRASSER, 'A'); return refus(b, 'activite', BRASSER) ?? refus(b, 'ouvrage', POTION); };
    expect([motif(brasseur('magie', [sac(LABO)])), motif(brasseur('magie', [sac(LABO, { etat: { id: 'brule' } }), RECETTES[0]()]), BOURG), motif({ ...brasseur('magie'), skills: [] })]).toEqual(['objetManquant', 'sansAtelier', 'craftNoSkill']);
  });

  it('Concocter brasse sans laboratoire, d’une Activité offerte par séance', () => {
    const b = banc(brasseur('alchimie', RECETTES.map((f) => f()), ['concocter']), VILLE);
    const activites = reste(b);
    brasser(b, {}, [4], { parTalent: 'concocter' });
    expect([doses(b)?.qty, activites - reste(b)]).toEqual([4, 0]);
    b.actions.fenetreChoisir('interlude', 'activite', BRASSER, 'A');
    expect(refus(b, 'parTalent', 'concocter')).toBe('jetFerme');
  });

  it('le laboratoire hors d’usage se répare chez un marchand : au prix de sa part, ou à moitié prix avec un Défaut', () => {
    const travail = (aRabais: boolean) => {
      const scene = emptyScene('echoppe', 4, 4);
      scene.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, merchant: { merchantArchetype: { id: 'armurier' }, settlement: 'ville' } });
      const abime = sac(LABO, { etat: { id: 'tres-abime' } });
      const b = ouvrirLeBanc({ catalogue: CAT, graine: 7701, desFixes: true, etat: { party: [brasseur('alchimie', [abime])], scene } });
      b.actions.ouvrirLeMarchand('pnj');
      validerLeLotDeDes(b.getState);
      const avant = brass(b);
      b.actions.fenetreChoisir('marchand', 'reparer', cleDuTravail(abime.uid, false, aRabais));
      const { etat, qualities } = lui(b).items![0];
      return { cout: avant - brass(b), etat, qualites: qualities.map((q) => q.id) };
    };
    expect([travail(false), travail(true)]).toEqual([{ cout: 4800, etat: undefined, qualites: [] }, { cout: 2400, etat: undefined, qualites: ['peu-fiable'] }]);
  });

  it('les ingrédients d’une potion se commandent au prix de la potion et arrivent datés de l’interlude suivant', () => {
    const cle = `ingredients-de-potion|${POTION}`;
    expect(orderCatalog(CAT).find((x) => x.id === cle)?.priceBrass).toBe(720);
    const b = banc({ ...brasseur('magie'), expertConnu: expertDeTest() });
    const avant = brass(b);
    b.actions.commanderLObjet('A', cle);
    expect([refusDeCommande(b.getState(), 'A', cle), avant - brass(b)]).toEqual([null, 720]);
    b.setState({ interlude: null, screen: 'campaign' });
    b.actions.ouvrirLInterlude(4);
    tirerSansEffet(b.getState);
    expect(lui(b).items!.find((i) => i.trappingId === 'ingredients-de-potion')).toMatchObject({ spec: POTION, preparee: { le: b.getState().gameTime } });
  });

  const REELLES = collectionDuCatalogue('trappings', reel).filter((x) => x.fabrication?.brassage);
  it('le catalogue porte les quatorze potions du livre', () => expect(REELLES).toHaveLength(14));
  it.each(REELLES.map((x) => [x.id, x.fabrication!.brassage!] as const))('%s se brasse par le geste : ses ingrédients payés, son DR au Test, ses doses datées', (id, { ingredients, dr, jours }) => {
    const b = banc(brasseur('magie', [sac(LABO), sac('recette-de-potion', {}, id)]));
    const avant = brass(b);
    pratiquer(b.getState, 'A', BRASSER, { ouvrage: id });
    const portes = b.getState().pendingCascade!.participants.flatMap((e) => e.modsDR ?? []).reduce((n, l) => n + l.dr, 0);
    expect([portes, avant - brass(b)]).toEqual([dr, toBrass(ingredients)]);
    const autre = banc(brasseur('magie', [sac(LABO), sac('recette-de-potion', {}, id)]));
    const activites = reste(autre);
    brasser(autre, { dr: 3 }, [4], { ouvrage: id });
    expect(activites - reste(autre)).toBe(jours > 28 ? 3 : jours > 8 ? 2 : 1);
    expect(doses(autre, id)).toMatchObject({ qty: 4, preparee: { dr: 3, voie: 'magie' } });
  });

  it('des herbes réunies par l’Activité, spécialisées, datées et sauvages, brassent la potion sans rien payer ; l’alchimie les refuse', () => {
    const cueillir = (voie: string) => {
      const h = brasseur(voie, [...MATERIEL(), sac('recette-de-potion', {}, 'musc-de-sanglier')]);
      const b = banc({ ...h, skills: [...h.skills, { id: 'savoir', spec: 'herbes', characteristic: 'intelligence', advances: 10 }] });
      const region = { id: 'marais', label: 'Marais', milieux: ['marais-tempere'], provenanceDesMilieux: { maison: 'fixture' } };
      b.setState({ worldMap: carteEcrite({ id: 'w', label: 'W', routes: [], regions: [region], places: [{ id: VILLE, label: VILLE, pos: { x: 0, y: 0 }, scene: { id: VILLE }, taille: 4, richesse: 3, region: { id: region.id }, services: [{ id: 'marche', kind: { id: 'marche' }, label: 'Marché' }] }] } as never) });
      pratiquer(b.getState, 'A', 'reunir-des-ingredients', { ouvrage: 'musc-de-sanglier' });
      expect(testOuvert(b.getState())?.mods).toContainEqual(expect.objectContaining({ value: 10 }));
      confirmerLeTestDuFlow(b, true, 1);
      expect(lui(b).items!.find((i) => i.trappingId === 'ingredients-de-potion')).toMatchObject({ spec: 'musc-de-sanglier', sauvage: true, preparee: { le: b.getState().gameTime } });
      return b;
    };
    const b = cueillir('herboristerie');
    const avant = brass(b);
    brasser(b, { dr: 2 }, [4], { ouvrage: 'musc-de-sanglier' });
    expect([avant - brass(b), quantite(b, 'ingredients-de-potion'), doses(b, 'musc-de-sanglier')?.qty]).toEqual([0, 0, 4]);
    const alchimie = cueillir('alchimie');
    alchimie.actions.fenetreChoisir('interlude', 'activite', BRASSER, 'A');
    alchimie.actions.fenetreChoisir('interlude', 'ouvrage', 'musc-de-sanglier', 'A');
    expect(refus(alchimie, 'ajouterLOption', 'ingredients|siens')).toBe('objetManquant');
  });

  it('En fumée : la potion est perdue, et le brasseur sent le soufre 1d10 jours (VDM 75 l.318)', () => {
    const { b, h } = catastrophe('alchimie', 4, 0, [3]);
    const odeur = () => (lui(b).activeEffects ?? []).filter((e) => e.effectId === 'odeur-de-soufre');
    expect([doses(b), odeur().length]).toEqual([undefined, 1]);
    expect(odeur()[0].duration).toEqual({ scale: 'clock', until: b.getState().gameTime + 3 * MINUTES_PER_DAY });
    expect(JSON.stringify(passiveMods(h).map((m) => m.op))).toContain('"sense":"odorat"');
  });
});
