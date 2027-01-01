/**
 * Un serviteur possédé a un corps, comme une bête (`PossessionVivante`) : ses maladies, ses Blessures, ses effets, sa mort,
 * ses faces de naissance et ses objets vivent dans sa possession et la suivent à la sauvegarde. Il ne monte pas en rencontre
 * et n'est ni animal à soigner, ni monture, ni bête de chasse. Lustria 87 l.51 ; LDB 20 l.10-14 ; LDB 18 l.294 ; #6536
 */
import { buildNightCascade } from './restFlow.testkit';
import { beforeEach, describe, expect, it } from 'vitest';
import { mutationById } from '../data/schemas/catalogue/mutations';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { effectiveArmourAt, poserLesBlessures } from '../engine/characteristics';
import { MINUTES_PER_DAY } from '../engine/clock';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { contractDisease } from '../engine/disease';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { attacherLaMutation } from '../engine/items/usure';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { enJours } from '../engine/maladie.testkit';
import { applyOps } from '../engine/ops';
import { estVivante, possessionLoadEnc, type PossessionVivante } from '../engine/possession';
import type { Combatant, ItemInstance } from '../engine/types';
import { garanti } from '../lib/garanti';
import { testScene } from '../scenes/scene.testkit';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { avanceEtapeCascade, draineEtapes } from './cascade.testkit';
import { betesHorsRencontre, ecrireLePorteur, inBattleId, laBeteEnJeu, porteurParId } from './monde/combatants';
import { jouerLEntretienDesRoundsEcoules } from './outOfCombatUpkeep';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { possessionsEnVue } from './possessionsEnVue';
import { betesDeChasse } from './recolte';
import { sleepParty } from './restFlow';
import { nomEnVue } from './visionDuGroupe';

const source = { book: 'livre-de-base', page: 1 } as const;
type Creature = NonNullable<LivreDeTest['creatures.json']>[number];
type Trapping = NonNullable<LivreDeTest['trappings.json']>[number];
const creature = (id: string, champs: Partial<Creature>): Creature => ({
  id, type: 'creatures', label: `Créature ${id}`, titre: null, folder: null, source,
  char: { M: 4, 'capacite-de-combat': 25, force: 30, endurance: 30, initiative: 20, agilite: 30, 'force-mentale': 20, B: 12 },
  traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [], ...champs,
} as Creature);
const trapping = (id: string, champs: Partial<Trapping>): Trapping => ({
  id, type: 'trappings', label: `Objet ${id}`, accord: 'masculin', categorie: 'trapping', subType: null, enc: 2,
  availability: null, qualities: [], price: null, source, ...champs,
} as Trapping);

const vide = catalogueDeTest({});
const [LIVREE, PLAQUE, BALLOT] = ['livree-de-la-fixture', 'plaque-de-la-fixture', 'ballot-de-la-fixture'].map((id) => idDeFixtureSousCatalogue('trapping', id, undefined, vide));
const MALADIE = idDeFixtureSousCatalogue('maladie', 'maladie-de-la-fixture', undefined, vide);
const VALET = 'valet-de-la-fixture', AUX_DES = 'valet-aux-des-de-la-fixture';
const POINGS = 'poings-de-la-fixture', ACCORDE = 'griffes-de-la-fixture', DE_CHASSE = 'chasse-de-la-fixture', EMACIE = 'maigreur-de-la-fixture';
const JOURS = { dice: { n: 1, sides: 10 }, unite: 'days' } as const;

const livre = livreDe(catalogueDuBanc());
const cat = catalogueDeTest({
  ...livre,
  'trappings.json': [...livre['trappings.json']!,
    trapping(LIVREE, {}), trapping(BALLOT, {}),
    trapping(PLAQUE, { categorie: 'armor', subType: { id: 'mailles' }, localisation: 'Corps', pa: 2 }),
  ],
  'traits.json': [...livre['traits.json']!,
    ...[POINGS, ACCORDE].map((id) => ({ id, type: 'traits', label: `Trait ${id}`, indice: { label: 'Indice' }, source, capabilities: { naturalWeapon: {} }, attaque: true, bfInclus: true })),
    { id: DE_CHASSE, type: 'traits', label: 'Chasse de la fixture', desc: 'Texte.', source, disciplineDeDressage: true, disciplineDeChasse: { specialisations: ['chien'], difficulty: 'complexe' } },
  ] as never,
  'maladies.json': [...(livre['maladies.json'] ?? []), {
    id: MALADIE, type: 'maladies', label: 'Maladie de la fixture', source, contractDifficulty: 'intermediaire', incubation: JOURS, duration: JOURS, symptoms: [],
  }],
  'mutations.json': [...livre['mutations.json']!,
    { id: EMACIE, type: 'mutations', label: 'Maigreur de la fixture', kind: 'physique', source, passive: [{ op: 'charMod', characteristic: 'endurance', mod: -10 }] },
  ] as never,
  'creatures.json': [...livre['creatures.json']!,
    creature(VALET, { traits: [{ id: POINGS, value: 5 }, { id: DE_CHASSE }, { id: 'dresse-dompte' }], trappings: [{ id: LIVREE }], pitance: { parSemaine: { gold: 2, silver: 0, brass: 0 }, source } }),
    creature(AUX_DES, { trappings: [{ id: LIVREE, count: { roll: { n: 1, sides: 10 } } }] }),
  ],
});

const objet = (id: string, etat: Partial<ItemInstance> = {}): ItemInstance =>
  ({ ...garanti(itemFromTrappingById(id, idsDeTest, undefined, undefined, cat), id, 'objet'), equipped: false, ...etat });

let banc: Banc;
let maitre: Combatant;
beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: cat });
  maitre = combattantDeTest({ id: 'maitre-de-la-fixture', camp: 'groupe', label: 'Maître' });
  banc.setState({ party: [maitre] });
});

/** La créature `id` acquise par le maître sous la nature `nature`, par la couture du jeu ; rend son uid. */
const acquerir = (id: string, items: ItemInstance[] = [], nature: PossessionVivante['nature'] = 'serviteur'): string =>
  banc.getState().ajouterLaPossession({ nature, ownerId: maitre.id, ref: { id }, location: { kind: 'avec-son-proprietaire' }, items });
const possession = (uid: string): PossessionVivante => garanti(banc.getState().possessions.filter(estVivante).find((p) => p.uid === uid), uid, 'possession vivante');
const auRepos = (uid: string): Combatant => laBeteEnJeu(banc.getState(), possession(uid));
/** Écrit au corps de `uid`, par la couture d'écriture d'un porteur, ce que `geste` fait à sa copie. */
const toucher = (uid: string, geste: (c: Combatant) => void) => banc.setState(ecrireLePorteur(banc.getState(), uid, (h) => {
  const c = structuredClone(h);
  geste(c);
  return c;
}));
const poserLesEtats = (c: Combatant, etats: Record<string, number>) => applyOps(c, Object.entries(etats).map(([id, value]) => ({ op: 'condition' as const, id: { id }, value })), {
  auteurId: null, idNeuf: idsDeTest, catalogue: cat, label: 'Fixture',
});
const nuits = (n: number, d100 = 5) => lesDesA(5, d100, () => {
  sleepParty(banc.getState, banc.setState, n, { fedDaily: 'offert' });
  draineEtapes(banc.getState);
});

describe('le corps d’un serviteur possédé (#6536)', () => {
  it('sa maladie vit avec les jours et survit à une sauvegarde relue', () => {
    const uid = acquerir(VALET);
    toucher(uid, (c) => { c.diseases = [contractDisease(MALADIE, { incubation: 'instant', duration: enJours(3) }, cat)!]; });
    const reste = () => possession(uid).corps?.diseases?.map((d) => [d.id, d.minutesLeft]);
    expect(reste(), 'prémisse').toEqual([[MALADIE, 3 * MINUTES_PER_DAY]]);
    lesDesA(5, 5, () => banc.getState().avancerLeTemps(MINUTES_PER_DAY));
    expect(reste()).toEqual([[MALADIE, 2 * MINUTES_PER_DAY]]);
    const avant = structuredClone(possession(uid));
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    banc.recomposer(cat);
    expect(possession(uid)).toEqual(avant);
    lesDesA(5, 5, () => banc.getState().avancerLeTemps(2 * MINUTES_PER_DAY));
    expect(reste(), 'guérie').toBeUndefined();
  });

  it('un État que le catalogue ne connaît plus quitte son corps au chargement', () => {
    const uid = acquerir(VALET);
    toucher(uid, (c) => { poserLesEtats(c, { extenue: 1 }); });
    expect(possession(uid).corps?.conditions, 'prémisse').toHaveLength(1);
    chargerSurLeBanc(banc, sauverLeBanc(banc).split('"extenue"').join('"etat-retire-de-la-fixture"'));
    expect(possession(uid).corps?.conditions ?? []).toEqual([]);
  });

  it('ses Blessures guérissent la nuit, et la fiche de son maître les dit', () => {
    const uid = acquerir(VALET);
    toucher(uid, (c) => { poserLesBlessures(c, { ...c.wounds, current: 1 }); });
    const vues = () => garanti(possessionsEnVue(banc.getState(), maitre.id).find((b) => b.uid === uid)?.blessures, uid, 'Blessures en vue');
    expect(vues(), 'prémisse').toMatchObject({ current: 1, max: 12 });
    nuits(1);
    expect(vues().current).toBeGreaterThan(1);
    expect(possession(uid).blessures ?? 12).toBe(vues().current);
  });

  it('la mutation qui baisse son maximum de Blessures lui reste, au repos, au dossier et à la sauvegarde relue, ses Blessures égales', () => {
    const uid = acquerir(VALET);
    const avant = auRepos(uid).wounds.max;
    let acquise: Combatant | undefined;
    toucher(uid, (c) => {
      poserLesBlessures(c, { ...c.wounds, current: 5 });
      attacherLaMutation(c, garanti(mutationById(EMACIE, cat), EMACIE, 'mutation'), [], [], cat);
      acquise = structuredClone(c);
    });
    const { current, max } = garanti(acquise, uid, 'porteur muté').wounds;
    expect(max, 'prémisse : le maximum a baissé').toBeLessThan(avant);
    expect(current, 'prémisse : il est blessé').toBeLessThan(max);
    const lu = () => {
      const { mutations, wounds } = auRepos(uid);
      expect(mutations?.map((m) => m.id)).toEqual([EMACIE]);
      expect(wounds).toMatchObject({ current, max });
      expect(possessionsEnVue(banc.getState(), maitre.id).find((b) => b.uid === uid)?.blessures).toMatchObject({ current, max });
    };
    lu();
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    banc.recomposer(cat);
    lu();
  });

  it('sa mort le détruit, au même journal qu’une bête', () => {
    const mourir = (nature: PossessionVivante['nature']) => {
      const uid = acquerir(VALET, [], nature);
      toucher(uid, (c) => {
        poserLesBlessures(c, { ...c.wounds, current: 0 });
        poserLesEtats(c, { inconscient: 1, hemorragique: 5 });
      });
      const debut = banc.getState().journal.length;
      lesDesA(1, 1, () => {
        jouerLEntretienDesRoundsEcoules(banc.getState, banc.setState, 5, banc.getState().gameTime + 5);
        draineEtapes(banc.getState);
      });
      const { destroyed, corps } = possession(uid);
      const lignes = banc.getState().journal.slice(debut);
      return { destroyed, dead: corps?.dead, deces: corps?.deces, lignes: JSON.parse(JSON.stringify(lignes).split(uid).join('UID')) as unknown[] };
    };
    const serviteur = mourir('serviteur');
    expect(serviteur).toMatchObject({ destroyed: true, dead: true, deces: { genre: 'hemorragie' } });
    expect(serviteur.lignes.length).toBeGreaterThan(0);
    expect(serviteur).toEqual(mourir('bete'));
  });

  it('l’effet à durée posé sur lui dure, puis s’éteint à l’échéance', () => {
    const uid = acquerir(VALET);
    toucher(uid, (c) => {
      applyOps(c, [{ op: 'grantTrait', trait: { id: ACCORDE, value: 5 } }], {
        auteurId: null, idNeuf: idsDeTest, label: 'Effet de la fixture', defaultUntilTime: banc.getState().gameTime + 60, catalogue: cat,
      });
    });
    const accorde = () => auRepos(uid).traits!.some((x) => x.id === ACCORDE);
    expect(accorde()).toBe(true);
    banc.getState().avancerLHorloge(61);
    expect([accorde(), possession(uid).corps?.activeEffects]).toEqual([false, undefined]);
  });

  it('son effet « pour la prochaine aventure » s’éteint à l’ouverture de l’interlude', () => {
    const uid = acquerir(VALET);
    toucher(uid, (c) => { c.activeEffects = [{ label: 'Effet d’aventure', duration: { scale: 'adventure' }, mods: [] } as never]; });
    expect(auRepos(uid).activeEffects, 'prémisse').toHaveLength(1);
    banc.actions.ouvrirLInterlude(1);
    expect(auRepos(uid).activeEffects ?? []).toEqual([]);
  });
});

describe('la naissance et les objets d’un serviteur (#6536)', () => {
  it('aux dés posés, il garde ses faces et la dotation qu’elles lui donnent', () => {
    banc = ouvrirLeBanc({ catalogue: cat, desFixes: true, etat: { party: [maitre] } });
    const uid = acquerir(AUX_DES);
    const graine = garanti(banc.getState().pendingCascade?.participants[0].de?.forcedRoll, uid, 'dé de la dotation');
    const face = graine === 10 ? 1 : graine + 1;
    avanceEtapeCascade(banc.getState, () => face);
    const { faces, items } = possession(uid);
    expect([banc.getState().pendingCascade, Object.values(faces ?? {}), items.reduce((n, i) => n + (i.qty ?? 1), 0)]).toEqual([null, [face], face]);
  });

  it('a tout son sac sur lui, l’armure qu’il porte le protège, et les armes de sa fiche restent', () => {
    const uid = acquerir(VALET, [objet(PLAQUE, { uid: 'plaque' }), objet(BALLOT, { uid: 'ballot' })]);
    const pa = () => effectiveArmourAt(auRepos(uid), 'corps', cat);
    const armes = () => auRepos(uid).weapons.map((w) => w.label);
    const nu = pa();
    const deLaFiche = armes();
    expect(deLaFiche.length, 'prémisse : sa fiche l’arme').toBeGreaterThan(0);
    banc.getState().equiperLObjet('plaque', true);
    expect([pa(), armes()]).toEqual([nu + 2, deLaFiche]);
    expect(auRepos(uid).items!.map((i) => i.trappingId)).toEqual([PLAQUE, BALLOT, LIVREE]);
    expect(auRepos(uid).traits!.map((x) => x.id)).toContain(POINGS);
  });

  it('ce qui est né avec lui ne pèse pas sur sa charge, un objet reçu si (MDG 54 l.37)', () => {
    const ballot = objet(BALLOT);
    expect([[], [ballot]].map((items) => possessionLoadEnc(possession(acquerir(VALET, items)), [], cat))).toEqual([0, ballot.enc]);
  });
});

describe('ce qu’un serviteur n’est pas (#6536)', () => {
  it('il se nomme et se résout en porteur, mais ne monte pas en rencontre, là où une bête de la même fiche y entre', () => {
    banc.getState().lancerLaScene(testScene());
    const [uid, bete] = (['serviteur', 'bete'] as const).map((nature) => acquerir(VALET, [], nature));
    expect(porteurParId(banc.getState(), uid)?.id).toBe(uid);
    expect(nomEnVue(banc.getState(), uid)).toBe(auRepos(uid).label);
    banc.getState().lancerLeCombat('enc-mutants');
    expect([uid, bete].map((id) => inBattleId(banc.getState().battle, id)?.id)).toEqual([undefined, bete]);
  });

  it('ni pitance, ni négligence, ni chasse, là où une bête de la même fiche en répond', () => {
    const [serviteur, bete] = (['serviteur', 'bete'] as const).map((nature) => acquerir(VALET, [], nature));
    expect(betesHorsRencontre(banc.getState()).map((c) => c.id)).toEqual([serviteur, bete]);
    expect(betesDeChasse(banc.getState(), 'groupe').map((c) => c.id)).toEqual([bete]);
    const pending = { places: { auberge: true }, couchages: [{ id: 'commune' }], quality: 'normale', jours: 1, phase: 'setup', perHero: { [maitre.id]: { lodging: 'chambre-1', food: 'repas' } } } as never;
    const { steps } = buildNightCascade(banc.getState, banc.setState, pending, { fedDaily: 'offert' });
    expect(steps.filter((s) => s.kind === 'animal-neglige').flatMap((s) => s.participants?.map((r) => r.id) ?? [])).toEqual([bete]);
    expect([serviteur, bete].map((uid) => possession(uid).corps?.hunger?.days)).toEqual([undefined, 1]);
    expect(possession(serviteur)).not.toHaveProperty('pitanceJusquAu');
  });
});
