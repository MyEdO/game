/**
 * La commande d'un artefact en interlude (MyEdO/game#738) : l'Activité Équipement sur mesure de chaque cœur fait naître
 * l'ouvrage, payé et attendu deux fois le temps de création de son genre ; à l'échéance, deux artisans en jettent le
 * produit fini, et sa bande dit ce que reçoit qui l'a commandé. ADE II 21 l.79-85, l.102-115 ; LDB 23 l.98 ; CRB 048 l.123
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { clore, pratiquer, tirerSansEffet, type Composee, expertDeTest } from './interlude.testkit';
import { draineCascade, type ChoisitCle, type PoseDe } from './cascade.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { avecLaPosition } from './compagnies';
import { seedBattleRng } from './battleRng';
import { COUTS_DE_L_INTERLUDE, refusDuChoix, reglageDuChoixDeFenetre } from './choixDeFenetre';
import { refusDeLaComposition } from './verdictsDInterlude/composition';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { createHero } from '../engine/character';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { fromBrass, toBrass } from '../engine/money';
import { desFixes, setDesFixes } from '../engine/fixedDie';
import type { Combatant } from '../engine/types';

const PLAIES = 'de-plaies-atroces';
const BOURG = lieuDeTest('bourg');
/** Les Qualités de toute arme de plaies atroces commandée. ADE II 21 l.79 */
const COMMANDEES = [PLAIES, 'raffine', 'solide'];

interface Coeur { coeur: '4e' | '5e'; activite: string; arme: string; prix: number }
const QUATRE: Coeur = { coeur: '4e', activite: 'equipement-sur-mesure', arme: 'arme-simple', prix: 240 * 50 * 4 };
const COEURS: Coeur[] = [QUATRE, { coeur: '5e', activite: 'equipement-sur-mesure-5e', arme: 'epee', prix: 4 * 240 * 50 * 4 }];

function client(id: string, coeur: Coeur['coeur'], or = 5000): Combatant {
  const h = withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: id, seed: 738 }), { gold: or, silver: 0, brass: 0 }, idsDeTest);
  return { ...h, id, expertConnu: expertDeTest(), ...(coeur === '5e' ? { progression: coeur } : {}) };
}
const catalogueDe = (coeur: Coeur['coeur']) => (coeur === '5e' ? { catalogue: catalogueDuJeu5e() } : {});

function interludeDe(coeur: Coeur['coeur'], ...party: Combatant[]): Banc {
  const banc = ouvrirLeBanc({ graine: 738, desFixes: false, ...catalogueDe(coeur), etat: { party, screen: 'interlude' } });
  ouvrir(banc, 3);
  tirerSansEffet(banc.getState);
  return banc;
}
function ouvrir(banc: Banc, semaines: number): void {
  banc.setState({ screen: 'interlude' });
  banc.actions.ouvrirLInterlude(semaines);
}
/** Passe un interlude entier de `semaines` semaines. */
function passer(banc: Banc, semaines: number): void {
  ouvrir(banc, semaines);
  tirerSansEffet(banc.getState);
  clore(banc);
}
const heros = (banc: Banc, id = 'A'): Combatant => banc.getState().party.find((h) => h.id === id)!;
const bourse = (banc: Banc, id = 'A'): number => toBrass(bourseOf(heros(banc, id)));
const reste = (banc: Banc, id = 'A'): number => banc.getState().interlude!.perHero[id].left;
const artefact = (banc: Banc, id = 'A') => heros(banc, id).items!.find((i) => i.qualities?.some((q) => q.id === PLAIES));
const qualites = (banc: Banc, id = 'A') => artefact(banc, id)?.qualities?.map((q) => q.id);
const commander = (banc: Banc, { activite, arme }: Coeur, c: Composee = {}, id = 'A'): void => pratiquer(banc.getState, id, activite, { ouvrage: arme, qualites: [PLAIES], ...c });
const refusDePratiquer = (banc: Banc) => refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, 'A');
const refusDeLActivite = (banc: Banc) => refusDuChoix(banc.getState(), 'interlude', 'activite', QUATRE.activite, 'A');

describe.each(COEURS)('commander un artefact au cœur $coeur', (c) => {
  it('l’arme de plaies atroces, Raffinée et Solide, se paie en entier, coûte deux Activités et une Faveur, et attend seize semaines', () => {
    const banc = interludeDe(c.coeur, client('A', c.coeur));
    const avant = [bourse(banc), reste(banc)];
    commander(banc, c);
    const { pendingOrders, favors, gameTime } = banc.getState();
    expect([avant[0] - bourse(banc), avant[1] - reste(banc)]).toEqual([c.prix, 2]);
    expect(favors).toMatchObject([{ heroId: 'A', niveau: 'mineure', sens: 'due', owedTo: 'Artisan' }]);
    expect(pendingOrders).toMatchObject([{ genre: 'ouvrage', heroId: 'A', objet: { trappingId: c.arme, qualities: [{ id: PLAIES }, { id: 'raffine' }, { id: 'solide', value: 1 }] }, commande: { semaines: 16 } }]);
    expect(pendingOrders[0].genre === 'ouvrage' && pendingOrders[0].pretLe).toBe(Math.floor(gameTime / 1440) + 16 * 8);
    expect(artefact(banc)).toBeUndefined();
  });

  it('rien à l’interlude non échu ; à l’échéance, elle va à qui l’a commandée, sauvegarde comprise', () => {
    const banc = interludeDe(c.coeur, client('B', c.coeur), client('A', c.coeur));
    commander(banc, c);
    clore(banc);
    ouvrir(banc, 13);
    expect(banc.getState().pendingCascade!.participants.some((e) => e.kind === 'produitFini')).toBe(false);
    tirerSansEffet(banc.getState);
    expect(banc.getState().pendingOrders).toHaveLength(1);
    clore(banc);
    const relu = ouvrirLeBanc({ desFixes: false, ...catalogueDe(c.coeur) });
    chargerSurLeBanc(relu, sauverLeBanc(banc));
    expect(relu.getState().pendingOrders).toEqual(banc.getState().pendingOrders);
    livrer(relu, 11);
    expect([qualites(relu), artefact(relu, 'B'), relu.getState().pendingOrders]).toEqual([COMMANDEES, undefined, []]);
  });
});

/** La graine sous laquelle les quatre Tests de deux ouvrages valent chacun leur succès sans complication. */
const GRAINE_DE_DEUX = 3583;

/** Ouvre l'interlude échu sur la graine `graine` et en joue la séquence, les choix tranchés par `choisir`. */
function livrer(banc: Banc, graine: number, choisir?: ChoisitCle): string[] {
  seedBattleRng(graine);
  ouvrir(banc, 1);
  return draineCascade(banc.getState, 60, undefined, choisir);
}

describe('à qui la Faveur est due (LDB 23 l.98)', () => {
  it.each(COEURS)('à l’artisan du lieu où se tient le groupe, au cœur $coeur', (c) => {
    const banc = interludeDe(c.coeur, client('A', c.coeur));
    banc.setState((s) => ({
      worldMap: { id: 'carte', label: 'Carte', routes: [], places: [{ id: BOURG, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'bourg' } }] },
      ...avecLaPosition(s, { lieu: BOURG }),
    }));
    commander(banc, c);
    expect(banc.getState().favors.map((f) => f.owedTo)).toEqual(['Artisan de Bourg']);
  });
});

describe('ce qui se compose', () => {
  it('les seules capacités du genre s’offrent, et seuls les ouvrages d’un genre, à leur prix de commande', () => {
    const banc = interludeDe('4e', client('A', '4e'));
    const { fenetreChoisir } = banc.actions;
    const valeurs = (axe: 'ouvrage' | 'ajouterLaQualite' | 'associe') => reglageDuChoixDeFenetre(banc.getState(), 'interlude', axe, 'A').valeurs!.map((v) => v.valeur);
    fenetreChoisir('interlude', 'activite', QUATRE.activite, 'A');
    expect(valeurs('ouvrage')).toContain('arme-simple');
    expect(valeurs('ouvrage')).not.toContain('corde');
    fenetreChoisir('interlude', 'ouvrage', 'arme-simple', 'A');
    expect(valeurs('ajouterLaQualite')).toContain(PLAIES);
    expect(valeurs('ajouterLaQualite')).not.toContain('raffine');
    expect(valeurs('associe')).toEqual([]);
    fenetreChoisir('interlude', 'ajouterLaQualite', PLAIES, 'A');
    expect(COUTS_DE_L_INTERLUDE.ouvrage!(banc.getState(), 'A').get('arme-simple')).toEqual({ prix: fromBrass(QUATRE.prix) });
  });

  it('deux capacités doublent le prix de l’arme', () => {
    const banc = interludeDe('4e', client('A', '4e'));
    const avant = bourse(banc);
    commander(banc, QUATRE, { qualites: [PLAIES, 'magique'] });
    expect(avant - bourse(banc)).toBe(QUATRE.prix * 2);
  });
});

describe('un artefact entier par lui-même', () => {
  const commande = (ouvrage: string, c: Composee = {}) => {
    const banc = interludeDe('4e', client('A', '4e', 20000));
    const avant = bourse(banc);
    commander(banc, QUATRE, { ouvrage, qualites: [], ...c });
    const [o] = banc.getState().pendingOrders;
    return { banc, paye: avant - bourse(banc), objet: o?.genre === 'ouvrage' ? o.objet : undefined, semaines: o?.genre === 'ouvrage' ? o.commande?.semaines : undefined };
  };

  it.each<[string, Composee, number, number, object]>([
    ['parchemin-de-sort', { spellId: 'flechette' }, 10, 2, { spec: 'flechette' }],
    ['anneau-de-protection', { groupId: 'dragons' }, 5 * 200, 8, { spec: 'dragons' }],
    ['cape-elfique', {}, 5 * 200, 16, {}],
    ['amulette-d-opale', {}, 5 * 200, 16, {}],
    ['sable-de-projection', {}, 5 * 200, 16, { qty: 4 }],
  ])('%s, au Sort ou au Groupe choisi, à son prix Raffiné et Solide et à deux fois son délai (ADE II 21 l.25-36, ADE II 21 l.71, ADE II 21 l.79)', (id, c, or, semaines, attendu) => {
    const o = commande(id, c);
    expect([o.paye, o.semaines]).toEqual([or * 240 * 4, semaines]);
    expect(o.objet).toMatchObject({ trappingId: id, ...attendu });
  });

  it('six flèches par création (ADE II 21 l.28)', () => {
    expect(commande('fleche', { qualites: ['fleche-magique'] }).objet).toMatchObject({ trappingId: 'fleche', qty: 6 });
  });

  it('sans Sort, il n’a pas de prix et ne se commande pas ; un Sort de Nécromancie ne se commande à aucun artisan', () => {
    const banc = interludeDe('4e', client('A', '4e'));
    const { fenetreChoisir } = banc.actions;
    fenetreChoisir('interlude', 'activite', QUATRE.activite, 'A');
    expect(COUTS_DE_L_INTERLUDE.ouvrage!(banc.getState(), 'A').get('parchemin-de-sort')).toBeUndefined();
    fenetreChoisir('interlude', 'ouvrage', 'parchemin-de-sort', 'A');
    expect(refusDePratiquer(banc)).toEqual({ motif: 'choixAFaire', choix: 'sort' });
    expect(reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'sort', 'A').valeurs!.map((v) => v.valeur)).not.toContain('reanimation');
    expect(refusDeLaComposition(banc.getState(), 'A', { activite: QUATRE.activite, cibles: { spellId: 'reanimation' }, ouvrage: 'parchemin-de-sort', atouts: [], defauts: [] }))
      .toEqual({ motif: 'sortHorsCommande', sort: { id: 'reanimation' } });
  });
});

describe('les refus', () => {
  it.each<[string, number, Composee, object]>([
    ['sans capacité', 5000, { qualites: [] }, { motif: 'choixAFaire', choix: 'capacite' }],
    ['sans ouvrage', 5000, { ouvrage: undefined, qualites: [] }, { motif: 'choixAFaire', choix: 'ouvrage' }],
    ['bourse courte', 199, {}, { motif: 'bourseInsuffisante' }],
  ])('%s', (_cas, or, c, refus) => {
    const banc = interludeDe('4e', client('A', '4e', or));
    const avant = [bourse(banc), reste(banc)];
    commander(banc, QUATRE, c);
    expect(refusDePratiquer(banc)).toMatchObject(refus);
    expect([bourse(banc), reste(banc), banc.getState().pendingOrders, banc.getState().favors]).toEqual([...avant, [], []]);
  });

  it.each(COEURS)('sans expert, au cœur $coeur', (c) => {
    const banc = interludeDe(c.coeur, { ...client('A', c.coeur), expertConnu: undefined });
    commander(banc, c);
    expect(refusDuChoix(banc.getState(), 'interlude', 'activite', c.activite, 'A')).toMatchObject({ motif: 'expertRequis' });
    expect(banc.getState().pendingOrders).toEqual([]);
  });

  it('une seule Activité restante', () => {
    const banc = interludeDe('4e', client('A', '4e'));
    const itl = banc.getState().interlude!;
    banc.setState({ interlude: { ...itl, perHero: { A: { ...itl.perHero.A, left: 1 } } } });
    commander(banc, QUATRE);
    expect(refusDeLActivite(banc)).toMatchObject({ motif: 'noActivityLeft' });
    expect(banc.getState().pendingOrders).toEqual([]);
  });

  it('un objet qu’aucun genre à tarif ne couvre', () => {
    const banc = interludeDe('4e', client('A', '4e'));
    expect(refusDeLaComposition(banc.getState(), 'A', { activite: QUATRE.activite, cibles: {}, ouvrage: 'corde', atouts: [PLAIES], defauts: [] }))
      .toEqual({ motif: 'artefactSansTarif', objet: { id: 'corde' } });
  });
});

describe('la livraison (ADE II 21 l.102-115)', () => {
  /** La commande de `A` échue, prête à s'ouvrir. */
  const echue = (): Banc => {
    const banc = interludeDe('4e', client('A', '4e'));
    commander(banc, QUATRE);
    clore(banc);
    passer(banc, 13);
    return banc;
  };
  const livree = (graine: number, choisir?: ChoisitCle) => {
    const banc = echue();
    const blessures = heros(banc).wounds.current;
    const etapes = livrer(banc, graine, choisir);
    return { banc, etapes, blessures };
  };

  it('les deux Tests se jettent par des artisans à fiche, sous leur propre Compétence', () => {
    const banc = echue();
    ouvrir(banc, 1);
    const tests = banc.getState().pendingCascade!.participants.filter((e) => e.kind === 'produitFini');
    expect(tests.map((e) => [e.teste, e.meta?.ouvrageDe])).toEqual([
      [{ skill: { id: 'savoir', spec: 'magie' } }, 'A'],
      [{ skill: { id: 'metier', spec: expect.any(String) } }, 'A'],
    ]);
    expect(banc.getState().party.some((h) => tests.some((e) => e.actorId === h.id))).toBe(false);
    expect(tests.every((e) => e.target! > 40)).toBe(true);
  });

  it('les dés de leurs fiches se tirent à la commande : une face posée fait la Spécialité de l’artisan (#7589)', () => {
    const metierLivre = (poser: PoseDe) => {
      const banc = interludeDe('4e', client('A', '4e'));
      const avant = desFixes();
      setDesFixes(true);
      try {
        commander(banc, QUATRE);
        expect(banc.getState().pendingCascade?.participants[0]).toMatchObject({ kind: 'naissance', worldOwner: true });
        draineCascade(banc.getState, 80, poser);
      } finally { setDesFixes(avant); }
      clore(banc);
      passer(banc, 13);
      ouvrir(banc, 1);
      return banc.getState().pendingCascade!.participants.filter((e) => e.kind === 'produitFini').map((e) => e.teste)[1];
    };
    const [graine, posee] = [metierLivre(() => undefined), metierLivre((e) => (e.meta?.opsDeCle && String(e.meta.opsDeCle).includes('-artisan:') && String(e.meta.opsDeCle).includes('competences') ? 1 : undefined))];
    expect(posee).not.toEqual(graine);
  });

  const choix = (cle: string): ChoisitCle => (e) => (e.kind === 'choixDOp' ? cle : undefined);

  it.each<[string, number, string[], ChoisitCle?]>([
    ['+6 : Incassable', 15, [...COMMANDEES, 'incassable']],
    ['+4 : un Atout que choisit qui commande', 106, [...COMMANDEES, 'pratique'], choix('pratique')],
    ['+2 : comme prévu', 11, COMMANDEES],
    ['-1 : une Particularité', 41, [...COMMANDEES, 'faim-anormale']],
    ['-2 : deux Particularités et un Défaut que choisit qui commande', 113, [...COMMANDEES, 'vitalite-puisee', 'laid', 'volumineux'], choix('volumineux')],
  ])('%s', (_dr, graine, attendues, choisir) => {
    const { banc } = livree(graine, choisir);
    expect([qualites(banc), banc.getState().pendingOrders]).toEqual([attendues, []]);
  });

  it('+1 : quatre semaines de plus, puis l’objet est remis sans rejeter les Tests', () => {
    const { banc } = livree(102);
    expect(qualites(banc)).toBeUndefined();
    const [retard] = banc.getState().pendingOrders;
    expect(retard).toMatchObject({ genre: 'ouvrage', heroId: 'A', pretLe: Math.floor(banc.getState().gameTime / 1440) + 4 * 8 });
    expect(retard).not.toHaveProperty('commande');
    clore(banc);
    passer(banc, 4);
    expect(livrer(banc, 111)).not.toContain('produitFini');
    expect([qualites(banc), banc.getState().pendingOrders]).toEqual([COMMANDEES, []]);
  });

  it('-4 : l’artisan recommence à ses frais, dans le même délai, et rejette ses Tests', () => {
    const { banc } = livree(30);
    expect(qualites(banc)).toBeUndefined();
    expect(banc.getState().pendingOrders).toMatchObject([{ genre: 'ouvrage', heroId: 'A', pretLe: Math.floor(banc.getState().gameTime / 1440) + 16 * 8, commande: { semaines: 16 } }]);
    const solde = bourse(banc);
    clore(banc);
    passer(banc, 16);
    expect(livrer(banc, 11)).toContain('produitFini');
    expect(qualites(banc)).toEqual(COMMANDEES);
    expect(bourse(banc)).toBeLessThanOrEqual(solde);
  });

  it('-6 : commande et prix perdus, aucun héros blessé', () => {
    const { banc, blessures } = livree(111);
    expect([qualites(banc), banc.getState().pendingOrders, heros(banc).wounds.current]).toEqual([undefined, [], blessures]);
  });

  it('deux commandes échues ensemble se jugent chacune sur ses deux Tests', () => {
    const banc = interludeDe('4e', client('A', '4e'), client('B', '4e'));
    commander(banc, QUATRE);
    commander(banc, QUATRE, {}, 'B');
    clore(banc);
    passer(banc, 13);
    ouvrir(banc, 1);
    const paires = () => banc.getState().pendingCascade!.participants.filter((e) => e.kind === 'produitFini').map((e) => e.meta?.objetCommande);
    const [a, , b] = paires();
    expect(paires()).toEqual([a, a, b, b]);
    expect(a).not.toBe(b);
  });

  it('un héros qui attend deux ouvrages les reçoit l’un et l’autre', () => {
    const banc = interludeDe('4e', client('A', '4e', 9000));
    const itl = banc.getState().interlude!;
    banc.setState({ interlude: { ...itl, perHero: { A: { ...itl.perHero.A, left: 4 } } } });
    commander(banc, QUATRE);
    commander(banc, QUATRE, { qualites: [] });
    expect(banc.getState().pendingOrders).toHaveLength(2);
    clore(banc);
    passer(banc, 13);
    expect(livrer(banc, GRAINE_DE_DEUX)).toContain('produitFini');
    expect(heros(banc).items!.filter((i) => i.qualities?.some((q) => q.id === PLAIES)).map((i) => i.qualities!.length)).toEqual([3, 3]);
  });
});
