/**
 * LA FENÊTRE D'INCANTATION EN DONNÉES (#3059) : chaque réglage que `fenetreDIncantation` annonce refuse exactement ce
 * que son verbe refuse, au banc du noyau (`desFixes` : le dé se pose par `jetImposerLeResultat('incantation')`). Incantation
 * Critique : LDB 46 l.26-32 (« si le Sort inflige des Dégâts, il inflige également une Blessure Critique », l.30) ;
 * Projectile en Zone d'Effet : LDB 47 l.451 ; Prières : LDB 40 ; Surincantation : LDB 47 l.15 ; pose de la zone :
 * LDB 47 l.15, l.28. Lanceur au siège MJ : réponse Q3 du design jugé (#3059).
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { draineCascade, naitreDOffice } from './cascade.testkit';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { fenetreDIncantation, refusDuChoixCritique, refusDeLaForme, refusDuPasDeSurincantation, refusDeLaPose, refusDuReglage } from './fenetreDIncantation';
import { castSpell } from './combat/incantation';
import { isDispellableCast } from './combat/dissipation';
import type { IncantationEnCours } from './pendings/incantation';
import { spells, findSpellById } from '../data/index';
import type { EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { EntreeVivante } from '../data/schemas/datasets';
import { setDataset } from '../data/overrides';
import { herosDeScenario } from '../scenes/test-scenarios/_heros';
import { createHero } from '../engine/character';
import { castAfterCrit, defaultCritChoice, sortInfligeDesDegats } from '../engine/testDeMagie';
import { castInfoIsPrayer } from '../engine/canauxDeMagie';
import { castingNumberOf, type CritChoice } from '../engine/magic';
import { conjureFormOptions } from '../engine/conjuredWeapons';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant } from '../engine/types';
import type { Jeu } from './etat';
import { REGLAGE_DE_L_AXE } from './reglagesDuJet';
import { idDeLIncantation, incantationPosee, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { poserLesBlessures } from '../engine/characteristics';

type SpellData = EntreeDuDataset<'spells'>;

const epreuve = (id: string, champs: Partial<SpellData>): EntreeVivante<SpellData> => ({
  id, label: id, type: 'spells', ecole: 'Magie des Arcanes', famille: 'arcane', subType: null, cn: 0,
  range: { kind: 'distance', value: { charOf: 'force-mentale' }, unite: 'm' },
  target: { kind: 'count', n: 1 },
  duration: { kind: 'instant' },
  desc: '',
  source: { book: 'livre-de-base', page: 238 },
  ...champs,
});
const BLESSURES: SpellData['effects'] = { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 3 }] } }] };
const ROUNDS = { kind: 'rounds', value: { charOf: 'force-mentale' } } as const;
const FIXTURES = {
  // Rituel au NI réduit pour un lanceur du Domaine du Feu (VDM 12 l.40) : armure durable, donc dissipable.
  rituel: epreuve('epreuve-rituel', {
    cn: 10,
    range: { kind: 'self' },
    target: { kind: 'self' },
    duration: ROUNDS,
    effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'ap', amount: 1 }] } },
    isRitual: true,
    ritual: {
      type: 'Rituel témoin', domains: [], xp: 200, reduced: { domains: ['feu'], cn: 4, xp: 200 },
      components: '', conditions: '', sacrifices: '', consequences: '',
    },
    echec: { kind: 'sequence', etapes: [] },
  }),
  degats: epreuve('epreuve-degats', { cn: 0, missile: false, effects: BLESSURES }),
  sansDegats: epreuve('epreuve-sans-degats', { cn: 0, missile: false, duration: ROUNDS }),
  puissance: epreuve('epreuve-puissance', { cn: 30, missile: false, duration: ROUNDS }),
  priere: epreuve('epreuve-priere', { cn: 4, missile: false, famille: 'beni', duration: ROUNDS }),
} satisfies Record<string, EntreeVivante<SpellData>>;

const original = [...spells];
beforeAll(() => { setDataset('spells', [...original, ...Object.values(FIXTURES)]); });
afterAll(() => { setDataset('spells', original); });

/** Lanceur maîtrisant Langue (Magick) et Prière : le dé 11 est un double réussi (Incantation Critique). */
function lanceur(id: string): Combatant {
  const h = herosDeScenario(idsDeTest, 'sorcier');
  h.id = id; h.label = id;
  h.skills = [
    ...h.skills.filter((s) => s.id !== 'langue' && s.id !== 'priere'),
    { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 60 },
    { id: 'priere', characteristic: 'sociabilite', advances: 60 },
  ] as typeof h.skills;
  return h;
}

/** Hors combat : `L` incante `spellId` sur `V` ; le dé `de` est posé par ses coutures, sauf `de` nul (jet à venir). */
function horsCombat(spellId: string, de: number | null = 11): { banc: Banc; V: Combatant } {
  const banc = ouvrirLeBanc({ desFixes: true });
  const L = lanceur('L');
  const V = { ...lanceur('V'), wounds: blessuresDeBase(30) } as Combatant;
  L.spells = [spellId];
  banc.setState({ battle: null, party: [L, V] });
  // Une Prière se pose ouverte : le lanceur d'épreuve n'a pas de culte.
  if (castInfoIsPrayer(findSpellById(spellId)!)) banc.setState({ ...incantationPosee({ casterId: L.id, targetId: V.id, spellId, missile: false, result: null }) });
  else banc.getState().incanterLeSort(L.id, spellId, V.id);
  expect(incantationEnCours(banc.getState()), `chemin : ${spellId} s’ouvre`).toMatchObject({ casterId: L.id, spellId });
  if (de != null) {
    jeterLIncantation(banc.getState());
    banc.getState().jetImposerLeResultat('cascade', de, idDeLIncantation(banc.getState()));
  }
  return { banc, V };
}

const choisi = (s: Jeu) => incantationEnCours(s)?.critChoice;
const effet = (s: Jeu, c: CritChoice) => fenetreDIncantation(s)?.critique?.options.find((o) => o.valeur === c);

describe('Incantation Critique : l’effet offert par la fenêtre est celui que le verbe accepte (LDB 46 l.26-32)', () => {
  it('Sort à op de Dégâts hors Projectile : « Blessure Critique » offerte et acceptée (LDB 46 l.30)', () => {
    const { banc } = horsCombat(FIXTURES.degats.id);
    expect(incantationEnCours(banc.getState())!.result, 'le double 11 lance le Sort').toMatchObject({ cast: true, isCritical: true });
    expect(effet(banc.getState(), 'critique')?.refus ?? null).toBeNull();
    banc.getState().jetRegler('cascade', 'effetCritique', 'critique', idDeLIncantation(banc.getState()));
    expect(choisi(banc.getState())).toBe('critique');
  });

  it('Arme aethyrique : ses attaques infligent les Dégâts, pas le Sort — « Blessure Critique » refusée', () => {
    const { banc } = horsCombat('arme-aethyrique');
    expect(incantationEnCours(banc.getState())!.result!.isCritical).toBe(true);
    expect(effet(banc.getState(), 'critique')?.refus).toBeTruthy();
    banc.getState().jetRegler('cascade', 'effetCritique', 'critique', idDeLIncantation(banc.getState()));
    expect(choisi(banc.getState())).toBeUndefined();
    banc.getState().jetRegler('cascade', 'effetCritique', 'ineluctable', idDeLIncantation(banc.getState()));
    expect(choisi(banc.getState()), 'les deux autres effets restent offerts').toBe('ineluctable');
  });

  it('Prière : aucune Incantation Critique (LDB 40) — ni fenêtre, ni verbe', () => {
    const { banc } = horsCombat(FIXTURES.priere.id);
    expect(fenetreDIncantation(banc.getState())!.critique).toBeNull();
    expect(refusDuChoixCritique(banc.getState(), 'critique')).toBeTruthy();
    banc.getState().jetRegler('cascade', 'effetCritique', 'critique', idDeLIncantation(banc.getState()));
    expect(choisi(banc.getState())).toBeUndefined();
  });

  for (const id of [FIXTURES.degats.id, FIXTURES.sansDegats.id, FIXTURES.puissance.id, 'arme-aethyrique']) {
    for (const c of ['critique', 'puissance', 'ineluctable'] as const) {
      it(`contrat ${id} / ${c} : refus annoncé ⇔ verbe qui refuse`, () => {
        const { banc } = horsCombat(id);
        const refus = effet(banc.getState(), c)?.refus ?? null;
        expect(refus, 'la fenêtre et le refus pur disent la même chose').toEqual(refusDuChoixCritique(banc.getState(), c));
        banc.getState().jetRegler('cascade', 'effetCritique', c, idDeLIncantation(banc.getState()));
        expect(choisi(banc.getState()) === c).toBe(refus === null);
      });
    }
  }
});

describe('Incantation Critique d’un lanceur humain : aucun effet retenu par défaut (B7)', () => {
  it('jet sous le NI à Critique : `choisie` nulle, le Sort ne part pas, ni Surincantation ni clôture avant le choix', () => {
    const { banc } = horsCombat(FIXTURES.puissance.id);
    const s = banc.getState();
    expect(incantationEnCours(s)!.result, 'le double 11 réussit sous le NI 30').toMatchObject({ cast: false, isCritical: true });
    expect(fenetreDIncantation(s)!.critique!.choisie).toBeNull();
    expect(castAfterCrit(incantationEnCours(s)!.result!, incantationEnCours(s)!.critChoice), '« Puissance totale » n’est pas lue en douce').toBe(false);
    expect(fenetreDIncantation(s)!.surincantation).toBeNull();
    banc.getState().jetValider('cascade');
    expect(incantationEnCours(banc.getState()), 'la clôture attend le choix').toBeTruthy();
    banc.getState().jetRegler('cascade', 'effetCritique', 'puissance', idDeLIncantation(banc.getState()));
    expect(castAfterCrit(incantationEnCours(banc.getState())!.result!, incantationEnCours(banc.getState())!.critChoice), 'choisi, le Sort part (LDB 46 l.31)').toBe(true);
  });
});

describe('Blessure Critique d’un Sort à Dégâts hors Projectile (LDB 46 l.30)', () => {
  it('l’effet choisi inflige une Blessure critique à la cible qui subit les Dégâts', () => {
    const { banc, V } = horsCombat(FIXTURES.degats.id);
    banc.getState().jetRegler('cascade', 'effetCritique', 'critique', idDeLIncantation(banc.getState()));
    banc.getState().jetValider('cascade');
    banc.reprendreTout();
    draineCascade(banc.getState);
    const cible = banc.getState().party.find((c) => c.id === V.id)!;
    expect(cible.wounds.current, 'les Dégâts du Sort sont subis').toBeLessThan(30);
    expect(cible.criticalWounds ?? 0).toBe(1);
  });

  it('témoin : « Force inéluctable » n’inflige aucune Blessure critique', () => {
    const { banc, V } = horsCombat(FIXTURES.degats.id);
    banc.getState().jetRegler('cascade', 'effetCritique', 'ineluctable', idDeLIncantation(banc.getState()));
    banc.getState().jetValider('cascade');
    banc.reprendreTout();
    expect(banc.getState().party.find((c) => c.id === V.id)!.criticalWounds ?? 0).toBe(0);
  });
});

describe('forme d’arme invoquée et ton de la Prière : le verbe refuse ce que la fenêtre n’offre pas', () => {
  it('Arme aethyrique : une forme hors des formes du lanceur est refusée, une forme offerte est retenue (LDB 47)', () => {
    const { banc } = horsCombat('arme-aethyrique', null);
    const vue = fenetreDIncantation(banc.getState())!;
    const L = banc.getState().party[0];
    expect(vue.forme!.options.map((o) => o.valeur)).toEqual(conjureFormOptions(L, banc.getState().catalogue).map((f) => f.weapon));
    expect(refusDeLaForme(banc.getState(), 'corde')).toBeTruthy();
    const posee = vue.forme!.choisie;
    banc.getState().jetRegler('cascade', 'formeConjuree', 'corde', idDeLIncantation(banc.getState()));
    expect(incantationEnCours(banc.getState())!.formeChoisie).toBe(posee);
    const offerte = vue.forme!.options[vue.forme!.options.length - 1].valeur as string;
    banc.getState().jetRegler('cascade', 'formeConjuree', offerte, idDeLIncantation(banc.getState()));
    expect(incantationEnCours(banc.getState())!.formeChoisie).toBe(offerte);
  });

  it('un Sort n’a pas de ton de Prière : le ton discret refusé, comme la fenêtre le dit (LDB 40 l.42)', () => {
    const { banc } = horsCombat(FIXTURES.sansDegats.id, null);
    expect(fenetreDIncantation(banc.getState())!.ton).toBeNull();
    expect(refusDuReglage(banc.getState(), 'discret')).toBeTruthy();
    banc.getState().jetRegler('cascade', 'discret', true, idDeLIncantation(banc.getState()));
    expect(incantationEnCours(banc.getState())!.discreet).toBeUndefined();
  });
});

/** Le combat de l'épreuve (`enc-mutants`) : le héros `H` et l'ennemi lanceur `E`, en Langue (Magick). */
function enCombat(banc: Banc) {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'H', careerTalent: { id: 'magie-mineure' }, seed: 707 });
  h.spells = ['explosion', 'carreau'];
  banc.setState({ party: [h] });
  banc.getState().lancerLaScene(testScene());
  naitreDOffice(banc.getState);
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  const b = banc.getState().battle!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  const [E, ...autres] = b.combatants.filter((c) => c.camp === 'ennemis');
  autres.forEach((e) => (e.dead = true));
  H.skills = [...H.skills.filter((s) => s.id !== 'langue'), { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 60 }] as typeof H.skills;
  H.characteristics['force-mentale'] = 40;
  poserLesBlessures(H, blessuresDeBase(99, 99, H));
  E.characteristics.intelligence = 48; E.characteristics['force-mentale'] = 53;
  E.skills = [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 40 }];
  E.spells = [FIXTURES.degats.id, FIXTURES.sansDegats.id];
  H.pos = { x: 2, y: 2 }; E.pos = { x: 4, y: 2 };
  banc.setState({ battle: { ...b, turn: b.order.indexOf(H.id), acted: false }, pendingCascade: null });
  return { H: banc.getState().battle!.combatants.find((c) => c.id === H.id)!, E: banc.getState().battle!.combatants.find((c) => c.id === E.id)! };
}

describe('pose de la Zone d’Effet : refusée sur un Sort qui ne part pas, la partie continue (LDB 47 l.15, l.28)', () => {
  it('Explosion ratée : la pose de la zone (`incantation.carte`) refusée, la fenêtre reste ouverte et s’applique', () => {
    const banc = ouvrirLeBanc({ desFixes: true });
    const { H } = enCombat(banc);
    banc.setState({ battle: { ...banc.getState().battle!, action: 'incantation', selectedSpellId: 'explosion' } });
    banc.getState().cliquerLaCase({ x: 9, y: 9 });
    expect(incantationEnCours(banc.getState()), 'chemin : la zone s’ouvre sans centre').toMatchObject({ casterId: H.id, zone: { center: null } });
    jeterLIncantation(banc.getState());
    banc.getState().jetImposerLeResultat('cascade', 99, idDeLIncantation(banc.getState()));
    expect(incantationEnCours(banc.getState())!.result!.cast).toBe(false);
    expect(fenetreDIncantation(banc.getState())!.pose!.refus).toEqual(refusDeLaPose(banc.getState(), true));
    expect(refusDeLaPose(banc.getState(), true)).toBeTruthy();
    banc.getState().jetRegler('cascade', 'carte', 'zone', idDeLIncantation(banc.getState()));
    expect(incantationEnCours(banc.getState())!.zone!.placing, 'la fenêtre ne s’efface pas').toBeFalsy();
    banc.getState().jetValider('cascade');
    const courante = () => { const p = banc.getState().pendingCascade!; return p.participants[p.cursor]; };
    expect(courante().kind, 'le jet raté reste dissipable : l’ennemi témoin contre (LDB 46 l.159)').toBe('contre-sort');
    banc.getState().jetValider('cascade');
    banc.getState().jetValider('cascade');
    expect(incantationEnCours(banc.getState()), 'l’incantation ratée se clôt : rien ne bloque').toBeNull();
  });
});

describe('lanceur ennemi au siège MJ : il surincante et annule comme un héros, jugé par la possession (Q3)', () => {
  it('annuler avant le jet, puis surincanter le jet lancé', () => {
    const banc = ouvrirLeBanc({ desFixes: true });
    const { H, E } = enCombat(banc);
    banc.setState({ net: { ...banc.getState().net, gmSeat: 0 } });
    const ouvrir = () => banc.setState({ ...incantationPosee({ casterId: E.id, targetId: H.id, spellId: FIXTURES.sansDegats.id, missile: false, result: null }) });
    ouvrir();
    expect(fenetreDIncantation(banc.getState())!.annulation).toBeNull();
    banc.getState().jetAnnuler('cascade');
    expect(incantationEnCours(banc.getState()), 'l’ennemi du MJ renonce').toBeNull();
    ouvrir();
    jeterLIncantation(banc.getState());
    banc.getState().jetImposerLeResultat('cascade', 3, idDeLIncantation(banc.getState()));
    const sur = fenetreDIncantation(banc.getState())!.surincantation!;
    expect(sur.axes.find((a) => a.axe === 'duration')!.refusDAllouer).toBeNull();
    banc.getState().jetRegler('cascade', 'surincantationDuree', 1, idDeLIncantation(banc.getState()));
    expect(incantationEnCours(banc.getState())!.overcast?.duration).toBe(1);
  });

  for (const gmSeat of [0, undefined]) {
    it(`contrat, siège MJ ${gmSeat ?? 'absent'} : pour chaque axe, refus annoncé ⇔ pas refusé`, () => {
      const banc = ouvrirLeBanc({ desFixes: true });
      const { H, E } = enCombat(banc);
      banc.setState({ net: { ...banc.getState().net, gmSeat: 0 } });
      banc.setState({ ...incantationPosee({ casterId: E.id, targetId: H.id, spellId: FIXTURES.sansDegats.id, missile: false, result: null }) });
      jeterLIncantation(banc.getState());
      banc.getState().jetImposerLeResultat('cascade', 3, idDeLIncantation(banc.getState()));
      banc.setState({ net: { ...banc.getState().net, gmSeat } });
      expect(refusDuPasDeSurincantation(banc.getState(), 'duration', 1) === null, 'le pas de Durée revient au seul siège qui pilote le lanceur').toBe(gmSeat === 0);
      for (const axe of ['range', 'duration', 'targets'] as const) {
        const avant = incantationEnCours(banc.getState())!.overcast?.[axe] ?? 0;
        const refus = refusDuPasDeSurincantation(banc.getState(), axe, avant + 1);
        banc.getState().jetRegler('cascade', REGLAGE_DE_L_AXE[axe], avant + 1, idDeLIncantation(banc.getState()));
        expect((incantationEnCours(banc.getState())!.overcast?.[axe] ?? 0) > avant, axe).toBe(refus === null);
      }
    });
  }
});

describe('le lanceur que conduit le moteur écrit sa politique au jet ; le lanceur humain non (B7)', () => {
  it('ennemi sans siège MJ, Sort à Dégâts : Incantation Critique écrite au jet (`defaultCritChoice`)', () => {
    const banc = ouvrirLeBanc();
    const { H, E } = enCombat(banc);
    let res: NonNullable<ReturnType<typeof incantationEnCours>> | null = null;
    // Recherche BORNÉE et déterministe d'un jet d'IA critique : le sujet est l'écriture du choix.
    for (let seed = 1; seed <= 200 && !res; seed++) {
      banc.getState().ensemencerLeTirage(seed);
      banc.setState({ pendingCascade: null });
      castSpell(banc.getState, banc.setState, E, H, FIXTURES.degats.id, null);
      const pc = incantationEnCours(banc.getState());
      if (pc?.result?.isCritical) res = pc;
    }
    expect(res, 'la fenêtre de graines produit une Incantation Critique de l’IA').toBeTruthy();
    expect(res!.critChoice).toBe(defaultCritChoice(res!.result!, sortInfligeDesDegats(FIXTURES.degats)));
  });
});

describe('le NI d’un Sort se lit à un seul site, `castingNumberOf` (B3)', () => {
  it('Rituel au NI réduit : l’effet durable porte le NI que le lanceur a vaincu, celui que la Dissipation visera (VDM 12 l.40 ; LDB 46 l.161)', () => {
    const banc = ouvrirLeBanc({ desFixes: true });
    const L = lanceur('L');
    L.talents = [...L.talents.filter((t) => t.talentId !== 'magie-des-arcanes'), { talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }];
    L.spells = [FIXTURES.rituel.id];
    banc.setState({ battle: null, party: [L] });
    banc.getState().incanterLeSort(L.id, FIXTURES.rituel.id, L.id);
    avanceEtapeCascade(banc.getState, undefined, () => 'incanter');
    jeterLIncantation(banc.getState());
    banc.getState().jetImposerLeResultat('cascade', 3, idDeLIncantation(banc.getState()));
    expect(incantationEnCours(banc.getState())!.result, 'chemin : le Rituel part au NI réduit').toMatchObject({ cast: true, niRequired: 4 });
    banc.getState().jetValider('cascade');
    banc.reprendreTout();
    const porteur = banc.getState().party.find((c) => c.id === L.id)!;
    const effet = (porteur.activeEffects ?? []).find((e) => e.spell?.spellId === FIXTURES.rituel.id);
    expect(effet?.spell?.ni).toBe(castingNumberOf(FIXTURES.rituel, {}, [], porteur, banc.getState().catalogue));
  });
});

const RULE = 'magie-vdm-incantation';
const projectile = { label: 'Trait d’essai', type: 'Magie des Arcanes', missile: true, damage: 4, cn: 2, range: null, target: 1, duration: null, desc: 'Il s’agit d’un Projectile magique avec Dégâts +4.' };

const crit = (cast: boolean, sl: number) => ({ cast, roll: 44, target: 60, sl, isCritical: true, isFumble: false });

describe('Registre des règles optionnelles — l’option VDM s’auto-rend dans le panneau (#733)', () => {
  it('entrée `magie-vdm-incantation` : groupe Magie, drapeau, DÉSACTIVÉE par défaut, réf VDM', () => {
    const def = entreeDe('reglesOptionnelles', RULE, catalogueDuProcessus());
    expect(def).toBeTruthy();
    expect(def!.group).toBe('Magie');
    expect(def!.kind).toBe('flag');
    expect(def!.default).toBe(false);
    expect(def!.citation).toBe('VDM 10 l.5-7');
    expect(def!.label).toBeTruthy();
    expect(def!.hint).toBeTruthy();
  });
});

describe('« Force inéluctable » et la Dissipation — la CONDITION diffère par régime', () => {
  const ldb = catalogueDuBanc();
  const vdm = catalogueDeTest({ ...livreDe(ldb), regles: { [RULE]: true } });

  /** Incantation FIGÉE au choix `ineluctable`, DR suffisant ou non. */
  const pc = (cast: boolean) => ({
    casterId: 'w', targetId: 't', spellId: 'x', missile: true,
    result: crit(cast, 3), critChoice: 'ineluctable' as const,
  }) as unknown as IncantationEnCours;

  it('option OFF (`LDB 46 l.32`) : « si vous obtenez suffisamment de DR » — sans le DR, le Sort reste dissipable', () => {
    expect(isDispellableCast(pc(true), projectile as never, ldb), 'DR suffisant → indissipable').toBe(false);
    expect(isDispellableCast(pc(false), projectile as never, ldb), 'DR insuffisant → dissipable').toBe(true);
  });

  it('option ON (`VDM 10 l.56`) : le choix suffit, sans condition de DR', () => {
    expect(isDispellableCast(pc(true), projectile as never, vdm)).toBe(false);
    expect(isDispellableCast(pc(false), projectile as never, vdm), 'aucune condition de DR sous VDM').toBe(false);
    // « Puissance totale » (`VDM 10 l.55`) reste dissipable dans le régime révisé.
    const puissance = { ...pc(false), critChoice: 'puissance' } as unknown as IncantationEnCours;
    expect(isDispellableCast(puissance, projectile as never, vdm)).toBe(true);
  });
});
