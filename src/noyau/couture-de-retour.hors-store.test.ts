import { maladieAuxDes, MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { projeterLesEtats, perteSansCritique } from '../engine/conditions';
import { poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import { createHero } from '../engine/character';
import { engage } from './creation/engagement.testkit';
import { testScene } from '../scenes/scene.testkit';
import { effetDArgentDuGroupe, flowFromEffects } from './monde/flow';
import { applyEffects } from './effets/effets';
import { finalizeBattle } from './combat/victoire';
import { inBattleId, laBeteEnJeu } from './monde/combatants';
import { touchActors } from './combatOrParty';
import { entrerDansLaCarriere, entrerEnCarriere } from './partyFlow';
import { seedBattleRng, battleRng } from './battleRng';
import { d100 } from '../engine/dice';
import { effectiveChar } from '../engine/characteristics';
import { applyExposureFailure } from '../engine/exposure';
import { entreeEnRencontre, carryOverState, isPersistentCondition, REPORT_DE_COMBATTANT } from '../engine/persistence';
import { bourseInstanceOf, bourseOf } from '../engine/bourse';
import type { Combatant } from '../engine/types';
import { readFileSync } from 'node:fs';
import { readCorpus } from '../../scripts/guards/lib/sourceCorpus.mjs';
import { porteDeTousLesProjets } from '../../scripts/guards/lib/porteDesProjets.mjs';
import { analyserCorpus, ast, typescript, type FichierSource } from '../../scripts/guards/lib/dialecte.mjs';
import type * as TS from 'typescript/ast';
import { draineEtapes } from './cascade.testkit';
import { sansDeclarationsDeMetadonnees } from '../../scripts/guards/lib/liaisonsDuProgramme.mjs';
import { join, posix } from 'node:path';
import { buildAdvancementView } from './monde/advancement';
import { learnableSpells } from '../engine/grimoire';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { careers } from '../data';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { sourceDeLaGraine } from './rollSeam';
import { choixParDefaut, naitreEnPersonnage } from '../engine/naissanceDuFamilier';
import type { Possession } from '../engine/possession';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);
import { poserLInventaire } from '../engine/items/pose';
import { emptyScene } from './monde/sceneNeuve';

// Coutures d'entrée et de retour d'un héros dans le combat (#2312).

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const jouer = (e: unknown) => applyEffects(() => banc.getState(), banc.setState, [e as never]);
const tirages = (n = 6) => Array.from({ length: n }, () => battleRng().int(1, 100));
const grp = (id: string) => banc.getState().party.find((h) => h.id === id)!;
const cbt = (id: string) => inBattleId(banc.getState().battle, id)!;
const fin = () => finalizeBattle(() => banc.getState(), banc.setState);

function combat(): string {
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  hero.talents.push({ talentId: 'magie-mineure', times: 1 });
  hero.spells = [];
  banc.setState({ battle: null, party: [hero], pendingCascade: null, pendingRoundStart: null, journal: [] });
  banc.getState().lancerLaScene(testScene());
  seedBattleRng(777);
  banc.getState().lancerLeCombat('enc-mutants', undefined, { noSurprise: true });
  banc.abandonner();
  return hero.id;
}

/** Clés dont l'objet (ou un élément de tableau) est PARTAGÉ entre les deux copies. */
function partages(a: Combatant, b: Combatant): string[] {
  if (a === b) return ['OBJET-ENTIER'];
  const ra = a as unknown as Record<string, unknown>, rb = b as unknown as Record<string, unknown>;
  const k: string[] = [];
  for (const key of Object.keys(ra)) {
    const va = ra[key], vb = rb[key];
    if (va && typeof va === 'object' && va === vb) k.push(key);
    if (Array.isArray(va) && Array.isArray(vb)) va.forEach((x, i) => { if (x && typeof x === 'object' && vb.includes(x)) k.push(`${key}[${i}]`); });
  }
  return k;
}

describe('coutures du héros en combat (#2312)', () => {
  it('aucune référence partagée entre le combattant et le héros du groupe, à l’entrée puis après chaque effet', () => {
    const id = combat();
    expect(partages(grp(id), cbt(id))).toEqual([]);
    const effets = [
      { type: 'giveTrapping', objet: { id: 'corde' }, heroId: id },
      { type: 'learnSpell', spell: { id: 'sommeil' }, heroId: id },
      { type: 'inflictDisease', disease: 'vers-de-test', heroId: id },
      { type: 'inflictTrauma', trauma: { id: 'fracture-bras-mineure' }, location: 'brasD', heroId: id },
      { type: 'giveSin', amount: 1, heroId: id },
      { type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: 10 }] },
      { type: 'ops', on: 'groupe', ops: [{ op: 'nourrir' }] },
      { type: 'restoreFortune' },
      effetDArgentDuGroupe({ gold: 1 }),
    ];
    for (const e of effets) {
      jouer(e);
      expect({ effet: e.type, cles: partages(grp(id), cbt(id)) }).toEqual({ effet: e.type, cles: [] });
    }
    expect(bourseInstanceOf(cbt(id))).toEqual(bourseInstanceOf(grp(id)));
    const corde = (c: Combatant) => c.items?.find((i) => i.trappingId === 'corde');
    expect(corde(cbt(id))).toBeDefined();
    expect(corde(cbt(id))).toEqual(corde(grp(id)));
    expect(bourseOf(cbt(id)).gold).toBeGreaterThan(0);
  });

  it('les handlers tirent leurs dés comme le corps de base : flux RNG inchangé', () => {
    const cat = catalogueDuBanc({ 'psycho-acquisition-optionnelle': true });
    banc.recomposer(cat);
    let id = combat(); seedBattleRng(4242); jouer({ type: 'inflictDisease', disease: 'vers-de-test', heroId: id });
    draineEtapes(banc.getState, 9);
    const nouvD = [cbt(id).diseases?.find((d) => d.id === 'vers-de-test'), tirages()];
    combat(); seedBattleRng(4242);
    expect(nouvD).toEqual([maladieAuxDes('vers-de-test', battleRng()), tirages()]);

    for (const graine of [1, 2, 3, 5, 8]) {
      id = combat(); seedBattleRng(graine); jouer({ type: 'ambitionLost', heroId: id });
      draineEtapes(banc.getState);
      const nouvA = tirages();
      combat(); seedBattleRng(graine); d100(battleRng());
      expect(nouvA, 'le seul d100 du Calme d’acquisition').toEqual(tirages());
    }
  });

  it('faim, soif et Chance gagnée en combat reviennent au groupe à finalizeBattle', () => {
    const cas: [unknown, (c: Combatant) => unknown][] = [
      [{ type: 'inflictHunger', jours: 2, target: 'groupe' }, (c) => c.hunger],
      [{ type: 'inflictThirst', jours: 2, target: 'groupe' }, (c) => c.thirst],
      [{ type: 'ops', on: 'heros', ops: [{ op: 'gainResource', resource: 'fortune', amount: 1 }] }, (c) => c.fortune],
    ];
    for (const [e, lire] of cas) {
      const id = combat();
      const avant = lire(grp(id));
      jouer(e);
      const enCombat = structuredClone(lire(cbt(id)));
      expect(enCombat).not.toEqual(avant);
      fin();
      expect(lire(grp(id))).toEqual(enCombat);
    }
  });

  it('la Chance dépensée en combat (pré-emption d’initiative, LDB 17 l.25) revient au groupe', () => {
    const id = combat();
    const b = banc.getState().battle!;
    banc.setState({ pendingRoundStart: {} as never, battle: { ...b, order: [...b.order.filter((x) => x !== id), id] } });
    cbt(id).weapons = [];
    const avant = cbt(id).fortune ?? 0;
    expect(avant).toBeGreaterThan(0);
    banc.getState().fenetreChoisir('debutDuRound', 'promouvoir', id);
    expect(cbt(id).fortune).toBe(avant - 1);
    banc.setState({ pendingRoundStart: null });
    fin();
    expect(grp(id).fortune).toBe(avant - 1);
  });

  it.each([['entamée', { spell: 'sommeil', dr: 2 }], ['dépensée', undefined]])('une réserve de Focalisation d’avant le combat, %s en combat, sort telle quelle (VDM 10 l.131-139 ; CRB 070 l.59)', (_, focus) => {
    const id = combat();
    grp(id).focus = { spell: 'sommeil', dr: 6 };
    cbt(id).focus = focus;
    fin();
    expect(grp(id).focus).toEqual(focus);
  });

  it('un effet en Rounds posé hors combat entre dans le combat avec ses Rounds restants (LDB 46 l.96)', () => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    const base = effectiveChar(h, 'capacite-de-tir');
    h.activeEffects = [{ label: 'Sort', characteristic: 'capacite-de-tir', bonus: 10, duration: { scale: 'rounds', left: 3 } }];
    banc.setState({ battle: null, party: [h], pendingCascade: null, pendingRoundStart: null, journal: [] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants', undefined, { noSurprise: true });
    banc.abandonner();
    expect(cbt(h.id).activeEffects?.map((e) => e.duration)).toEqual([{ scale: 'rounds', left: 3 }]);
    expect(effectiveChar(cbt(h.id), 'capacite-de-tir')).toBe(base + 10);
  });

  it('un effet d’horloge posé hors combat (Exposition au froid) entre dans le combat', () => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    const base = effectiveChar(h, 'capacite-de-tir');
    applyExposureFailure(h, 1, battleRng().int(1, 10), 'froid', banc.getState().gameTime, banc.getState().catalogue, perteSansCritique(banc.getState().catalogue));
    expect(effectiveChar(h, 'capacite-de-tir')).toBeLessThan(base);
    banc.setState({ battle: null, party: [h], pendingCascade: null, pendingRoundStart: null, journal: [] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants', undefined, { noSurprise: true });
    banc.abandonner();
    expect(effectiveChar(cbt(h.id), 'capacite-de-tir')).toBe(effectiveChar(grp(h.id), 'capacite-de-tir'));
    expect(effectiveChar(cbt(h.id), 'capacite-de-tir')).toBeLessThan(base);
  });

  it('l’entrée en rencontre pose les valeurs d’entrée et ne garde que les États persistants', () => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    poserLElan(h, 3); h.tookCriticalThisFight = true; h.woundDressed = true; h.roundsAtZero = 2; h.soinRencontreUtilise = true;
    h.dosesDeRencontre = ['potion-de-guerison']; h.marquesDeDose = { 'racine-de-terre': 3 };
    h.engagedWith = ['x']; projeterLesEtats(h, [{ id: 'au-sol', value: 1 }, { id: 'extenue', value: 1 }] as never);
    const c = entreeEnRencontre(h, []);
    expect(c).toMatchObject({ advantage: 0, tookCriticalThisFight: false, woundDressed: false, roundsAtZero: 0, soinRencontreUtilise: false, dosesDeRencontre: [], marquesDeDose: { 'racine-de-terre': 3 }, engagedWith: [] });
    expect([isPersistentCondition('au-sol'), isPersistentCondition('extenue')]).toEqual([false, true]);
    expect(c.conditions.map((x) => x.id)).toEqual(['extenue']);
    expect(partages(h, c)).toEqual([]);
  });

  it('le retour ne reporte que les champs classés comme sortant du combat', () => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    const sortants = Object.entries(REPORT_DE_COMBATTANT).filter(([, r]) => r.sort !== false).map(([k]) => k);
    expect(Object.keys(carryOverState(h, [])).every((k) => sortants.includes(k))).toBe(true);
    expect(carryOverState({ ...h, pos: { x: 9, y: 9 } }, [])).not.toHaveProperty('pos');
  });

  it('touchActors est la seule couture qui recopie la file de combat pour la re-rendre', () => {
    const forme = /combatants:\s*\[\.\.\.[\w!.()]*combatants\]/;
    const sites = readCorpus(['src'])
      .filter(({ rel }) => rel !== 'src/noyau/combatOrParty.ts')
      .flatMap(({ rel, text }) => text.split('\n').map((l, i) => [`${rel}:${i + 1}`, l] as const))
      .filter(([, l]) => forme.test(l))
      .map(([site]) => site);
    expect(sites).toEqual([]);
  });

  it('touchActors notifie la file de combat que lit le jeu', () => {
    const id = combat();
    const s = banc.getState();
    const patch = touchActors(s);
    expect(patch.battle!.combatants).not.toBe(s.battle!.combatants);
    expect(inBattleId(patch.battle!, id)).toBe(cbt(id));
  });
});

describe('dépenses de PX refusées en combat (LDB 06 l.589)', () => {
  const PROGRESSION = 'src/noyau/progressionDuHeros.ts';
  const PREVISION = 'simulerAchatsDeProgression';
  const RESOLVEUR = 'resoudreAchatDeProgression';

  interface Appel {
    nom: string;
    ligne: number;
    porteur?: string;
    differe: boolean;
    dansRappelDeDepense: boolean;
  }

  function graphe({ rel, text }: FichierSource) {
    const ts = typescript();
    const arbre = ast({ rel, text })!;
    const fonctions = new Map(arbre.statements
      .filter((n): n is TS.FunctionDeclaration => ts.isFunctionDeclaration(n) && !!n.name && !!n.body)
      .map((n) => [n.name!.text, {
        declaration: n.name!,
        corps: n.body!.getText(arbre),
        exportee: n.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) ?? false,
      }]));
    const appels: Appel[] = [];
    const referencesIndirectes = new Set<string>();
    function visiter(n: TS.Node, porteur?: string, dansRappelDeDepense = false, differe = false): void {
      if (ts.isFunctionDeclaration(n) && n.parent === arbre) porteur = n.name?.text;
      if (ts.isArrowFunction(n) || ts.isFunctionExpression(n) || ts.isMethodDeclaration(n)) differe = true;
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) {
        const nom = n.expression.text;
        appels.push({ nom, porteur, differe, dansRappelDeDepense, ligne: arbre.getLineAndCharacterOfPosition(n.getStart(arbre)).line + 1 });
        n.forEachChild((enfant) => visiter(enfant, porteur, dansRappelDeDepense || (
          nom === 'depenserPx' && enfant === n.arguments[3] && (ts.isArrowFunction(enfant) || ts.isFunctionExpression(enfant))
        ), differe));
        return;
      }
      if (ts.isIdentifier(n) && fonctions.has(n.text) && n !== fonctions.get(n.text)!.declaration
        && !(ts.isCallExpression(n.parent) && n.parent.expression === n)) referencesIndirectes.add(n.text);
      n.forEachChild((enfant) => visiter(enfant, porteur, dansRappelDeDepense, differe));
    }
    visiter(arbre);
    return { fonctions, appels, referencesIndirectes };
  }

  function appelantsTransitifs(appels: readonly Appel[], cibles: readonly string[]): Set<string> {
    const atteints = new Set(cibles);
    let taille: number;
    do {
      taille = atteints.size;
      for (const { nom, porteur, differe } of appels) if (porteur && !differe && atteints.has(nom)) atteints.add(porteur);
    } while (atteints.size > taille);
    return atteints;
  }

  /** Exige que toute remontée d'un appel moteur mène à un rappel de dépense ou au sélecteur de prévision. */
  function proteges(rel: string, g: ReturnType<typeof graphe>, nomsMoteur: readonly string[]): string[] {
    function couvert(appel: Appel, visites: readonly string[]): boolean {
      if (appel.dansRappelDeDepense) return true;
      const { porteur } = appel;
      if (!porteur || visites.includes(porteur)) return false;
      if (rel === PROGRESSION && porteur === PREVISION) return appel.nom === RESOLVEUR;
      if (g.fonctions.get(porteur)?.exportee !== false || g.referencesIndirectes.has(porteur)) return false;
      const appelants = g.appels.filter((a) => a.nom === porteur);
      return appelants.length > 0 && appelants.every((a) => couvert(a, [...visites, porteur]));
    }
    return g.appels.filter((a) => nomsMoteur.includes(a.nom) && !couvert(a, [])).map((a) => `${rel}:${a.ligne}`);
  }

  /** Les exports des gestes du groupe qui passent par la couture d'écriture de PX, d'un module à celui qui l'importe. */
  const derivees = (): string[] => [PROGRESSION, 'src/noyau/partyFlow.ts'].reduce<string[]>((atteints, rel) => {
    const { appels, fonctions } = graphe({ rel, text: readFileSync(join(__dirname, posix.basename(rel)), 'utf-8') });
    return [...atteints, ...[...appelantsTransitifs(appels, atteints)].filter((nom) => !atteints.includes(nom) && fonctions.get(nom)?.exportee)];
  }, ['depenserPx']).filter((nom) => nom !== 'depenserPx');

  const FAMILIER = 'pos-familier';
  /** La bête du héros `ownerId`, née en Personnage, à 5 000 PX. */
  const familier = (ownerId: string): Possession => {
    const cat = banc.getState().catalogue;
    const fiche = collectionDuCatalogue('creatures', cat).find((c) => c.especeDeNaissance && c.specialisationDeDressage)!;
    const nue: Possession & { nature: 'bete' } = { uid: FAMILIER, nature: 'bete', ownerId, location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: fiche.id } };
    const nee = naitreEnPersonnage(nue, choixParDefaut(entreeDe('species', fiche.especeDeNaissance!.id, cat)!, cat), sourceDeLaGraine, cat);
    return { ...nee, corps: { ...nee.corps, xp: 5000 } };
  };

  const laBete = () => laBeteEnJeu(banc.getState(), banc.getState().possessions[0] as Possession & { nature: 'bete' });

  /** Une dépense valide pour `c` (lu là où le jeu lit), ou pour sa bête, hors du refus. */
  const DEPENSES: Record<string, (c: Combatant) => void> = {
    acheterLaCaracteristique: (c) => banc.getState().acheterLaCaracteristique(c.id, 'capacite-de-combat'),
    acheterLaCompetence: (c) => { const sk = buildAdvancementView(banc.getState(), c).skills.find((x) => x.known)!; banc.getState().acheterLaCompetence(c.id, sk.skill); },
    acheterLeTalent: (c) => { const ta = buildAdvancementView(banc.getState(), c).talents.find((x) => x.talentId && !x.maxReached)!; banc.getState().acheterLeTalent(c.id, { id: ta.talentId!, spec: ta.spec }); },
    acheterLeTrait: () => banc.getState().acheterLeTrait(FAMILIER, buildAdvancementView(banc.getState(), laBete()).traits[0].trait),
    donnerDesPx: () => banc.getState().donnerDesPx(FAMILIER, 1),
    jouerAchatDeProgression: (c) => banc.getState().acheterLeSort(c.id, learnableSpells(c).find((x) => x.cost > 0)!.spell.id),
    entrainerLaProthese: (c) => banc.getState().entrainerLaProthese(c.items!.find((i) => i.trappingId === 'fausse-jambe')!.uid),
    changerDeCarriere: (c) => banc.getState().changerDeCarriere(c.id, careers.find((x) => x.id !== c.career)!.id, 1),
    entrerDansLaCarriere: (c) => entrerDansLaCarriere(banc.getState, banc.setState, c.id, careers.find((x) => x.id !== c.career)!.id, 1),
    entrerEnCarriere: (c) => { entrerEnCarriere(banc.getState, banc.setState, c.id, { op: 'entrerEnCarriere', carrieres: careers.flatMap((x) => (x.id === c.career ? [] : [x.id])), plusHaut: { niveau: 2, px: 100 } }, undefined); },
  };

  const heros = (): Combatant => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    h.talents.push({ talentId: 'magie-mineure', times: 1 });
    h.spells = [];
    h.spells = learnableSpells(h).slice(0, 10).map((x) => x.spell.id); // au-delà des sorts inclus au Talent
    poserLInventaire(h, [...(h.items ?? []), { ...itemFromTrappingById('fausse-jambe', idsDeTest)!, equipped: true }]);
    h.xp = 5000;
    return h;
  };

  /** La ligne `i` est-elle dans le corps d'un appel `depenserPx(get, …)` ? Remonte jusqu'à l'appel, sans
   *  franchir une déclaration de fonction. */
  const dansLaCouture = (lignes: readonly string[], i: number): boolean => {
    for (let j = i; j >= 0; j--) {
      if (lignes[j].includes('depenserPx(get')) return true;
      if (/^(export )?(async )?function /.test(lignes[j])) return false;
    }
    return false;
  };
  /** La fonction déclarée qui contient la ligne `i`. */
  const fonctionDe = (lignes: readonly string[], i: number): string | undefined => {
    for (let j = i; j >= 0; j--) {
      const nom = /^(?:export )?(?:async )?function (\w+)/.exec(lignes[j])?.[1];
      if (nom) return nom;
    }
    return undefined;
  };
  const sansCommentaire = (l: string) => l.replace(/\s*\/\/.*$/, '').trim();

  /** Classement TOTAL des écritures de `xp` (forme `.xp =`, `.xp -=`, `.xp +=` ou clé `xp: `) de `src` et `projets`.
   *  `depense` : doit vivre dans un appel `depenserPx` ; `moteur` : la dépense pure, du moteur, que seul un
   *  flux passé à `depenserPx` importe (test suivant), ou du résolveur d'achat ; `gain` : le seul crédit, dans le corps de `crediterLesPx` du noyau. Clé : `fichier | ligne sans commentaire`. */
  const ECRITURES_XP: Record<string, 'depense' | 'moteur' | 'gain' | 'creation' | 'fixture' | 'type' | 'lecture'> = {
    'src/data/schemas/defs/magie/spells.ts | xp: z.number(),': 'type',
    'src/noyau/monde/advancement.ts | xp: number;': 'type',
    'src/noyau/monde/advancement.ts | xp: () => xp,': 'lecture',
    'src/noyau/pendings/echeances.ts | xp: Readonly<Record<string, number>>;': 'type',
    'src/engine/persistence.ts | xp: PERSISTE, xpGagnes: PERSISTE, charAdvances: PERSISTE, careerLevel: PERSISTE, careerSlotChoices: PERSISTE, choixDeDotation: PERSISTE,': 'type',
    'src/noyau/combat/victoire.ts | set({ pendingVictory: { xp: {}, gold: fromBrass(part.bourses), ...(gear.length ? { gear } : {}), defeated: vaincusDuCombat(get(), get().battle!, issues), destinataires: repartirLeButin(get(), gear, part.receveurs) } });': 'lecture',
    'src/noyau/combat/registre.ts | xp: Object.fromEntries(herosPlaces(get()).flatMap((h) => {': 'lecture',
    'src/engine/character.ts | xp: opts.xpBonus ?? 0,': 'creation',
    'src/engine/character.ts | xp: number;': 'type',
    'src/engine/character.ts | xp: r.xp,': 'creation',
    'src/data/pregens.ts | xp: d.xp,': 'creation',
    'src/data/schemas/defs/personnages/pregens.ts | xp: entier(0),': 'type',
    "src/data/schemas/defs/personnages/pregens.ts | xp: { label: 'Expérience actuelle' },": 'type',
    'src/engine/heroDeFiche.ts | xp: fiche.xp ?? 0,': 'creation',
    'src/engine/naissanceDuFamilier.ts | xp: 0,': 'creation',
    'src/scenes/test-scenarios/magie.ts | sorc.xp = 300;': 'fixture',
    'src/scenes/test-scenarios/_casters.ts | h.xp = 2000;': 'fixture',
    'src/scenes/test-scenarios/voyage.ts | aldric.xp = 300;': 'fixture',
    'src/scenes/test-scenarios/pretre-et-commandements.ts | }), { xp: 100 }),': 'fixture',
    'src/scenes/test-scenarios/entre-deux-aventures.ts | xp: 200,': 'fixture',
    'src/engine/advancement.ts | hero.xp = (hero.xp ?? 0) - cost;': 'moteur',
    'src/engine/advancement.ts | hero.xp = (hero.xp ?? 0) - v.cost;': 'moteur',
    'src/noyau/monde/planDuNiveau.ts | const credite: Combatant = { ...porte, xp: xp + cout };': 'lecture',
    'src/noyau/creation/ficheDuBrouillon.ts | const r = simulerAchatsDeProgression(etat, { ...c, xp: (c.xp ?? 0) + cout }, [{ verbe: \'changerDeCarriere\', args: [c.id, carriere, garanti(premierNiveau(carriere, cat), carriere, \'premier niveau de la carrière\').niveau] }]);': 'lecture',
    'src/noyau/monde/planDuNiveau.ts | let porte: Combatant = { ...(naissance ? armerDuPlan(porterAuNiveau(c, naissance, idNeuf, des, cat, selection), idNeuf, cat) : c), xp: (c.xp ?? 0) + px };': 'creation',
    'src/hote/planEnScene.ts | xp: number;': 'type',
    'src/hote/planEnScene.ts | xp: vue.xp, rang: { niveau: vue.careerLevel, nom: vue.levelLabel }, faites, toutes: faites + etapes.length, etapes, passage,': 'lecture',
    'src/noyau/monde/planDuNiveau.ts | export const budgetDeDevis = (c: Combatant): Combatant => ({ ...c, xp: Number.MAX_SAFE_INTEGER });': 'lecture',
    'src/noyau/progressionDuHeros.ts | return { ...c, xp: (c.xp ?? 0) + n, xpGagnes: (c.xpGagnes ?? 0) + Math.max(0, n) };': 'gain',
    'src/noyau/progressionDuHeros.ts | return { heros: { ...heros, xp: (heros.xp ?? 0) - offre.cost, traits: [...(heros.traits ?? []), { id: trait }] }, cout: offre.cost, trait };': 'moteur',
    'src/noyau/progressionDuHeros.ts | depenserPx(get, set, [maitre.id, possessionUid], (c) => ({ ...c, xp: (c.xp ?? 0) + (c.id === possessionUid ? montant : -montant) }), undefined);': 'depense',
    'src/noyau/succession.ts | heros: destin || px ? { ...heros, ...(destin ? { fate: (heros.fate ?? 0) + destin } : {}), ...(px ? { xp: (heros.xp ?? 0) + px } : {}) } : heros,': 'creation',
    'src/noyau/partyFlow.ts | clone.xp = (clone.xp ?? 0) - tier.px;': 'depense',
    'src/noyau/partyFlow.ts | if (!depenserPx(get, set, heroId, (h) => entre({ ...h, xp: (h.xp ?? 0) - cout }), source)) return [];': 'depense',
    'src/noyau/interlude/entrainement.ts | depenserPx(get, set, h.id, (lu) => ({ ...lu, xp: Math.max(0, (lu.xp ?? 0) - xpCost) }), source);': 'depense',
    'projets/roguelite/balayage.ts | h.c.xp = 1e6;': 'fixture',
    'projets/roguelite/balayage.ts | e.heros(id)!.c.xp = 1e6;': 'fixture',
  };

  it('les clés PX de métadonnées ne cachent aucune écriture exécutée', () => {
    const text = `import { nommerChamps as nommer } from '../data/schemas/grammaire/meta';
      nommer(schema, { xp: { label: 'PX' }, autre: { label: (hero.xp -= 2) }, exemple: donne({ xp: 3 }) });`;
    const code = sansDeclarationsDeMetadonnees({ rel: 'src/noyau/probe.ts', text });
    expect([...code.matchAll(/\.xp\s*[-+]?=(?!=)|\bxp:\s/g)].map((m) => m[0])).toEqual(['.xp -=', 'xp: ']);
  });

  it('toute écriture de PX de src et projets est classée, et chaque dépense vit dans un appel depenserPx', () => {
    const ecriture = /\.xp\s*[-+]?=(?!=)|\bxp:\s/;
    const sites: Array<{ cle: string; site: string; couture: boolean; fonction?: string }> = [];
    for (const { fichier, sourceFile, checker } of analyserCorpus(readCorpus(['src', 'projets'], { porte: porteDeTousLesProjets }).filter(({ text }) => ecriture.test(text)))) {
      const lignes = fichier.text.split('\n');
      const code = sansDeclarationsDeMetadonnees(fichier, sourceFile ?? undefined, checker).split('\n');
      sites.push(...lignes.flatMap((l, i) => (ecriture.test(code[i]) ? [{ cle: `${fichier.rel} | ${sansCommentaire(l)}`, site: `${fichier.rel}:${i + 1}`, couture: dansLaCouture(lignes, i), fonction: fonctionDe(lignes, i) }] : [])));
    }
    expect(sites.filter((x) => !(x.cle in ECRITURES_XP)).map((x) => `${x.site} — ${x.cle}`)).toEqual([]);
    expect(sites.filter((x) => ECRITURES_XP[x.cle] === 'depense' && !x.couture).map((x) => x.site)).toEqual([]);
    expect(sites.filter((x) => ECRITURES_XP[x.cle] === 'gain').map((x) => `${x.cle} @ ${x.fonction}`), 'un seul crédit de PX : `crediterLesPx`').toEqual(['src/noyau/progressionDuHeros.ts | return { ...c, xp: (c.xp ?? 0) + n, xpGagnes: (c.xpGagnes ?? 0) + Math.max(0, n) }; @ crediterLesPx']);
    expect(Object.keys(ECRITURES_XP).filter((cle) => !sites.some((x) => x.cle === cle))).toEqual([]);
  });

  it('les dépenses du moteur passent par la couture d’écriture ou le sélecteur de prévision', () => {
    const MOTEUR = 'src/engine/advancement.ts';
    const corpus = readCorpus(['src']);
    const moteur = graphe(corpus.find((f) => f.rel === MOTEUR)!);
    const ecritures = [...moteur.fonctions].filter(([, f]) => /\.xp\s*[-+]?=(?!=)/.test(f.corps)).map(([nom]) => nom);
    const depenses = [...appelantsTransitifs(moteur.appels, ecritures)].filter((nom) => moteur.fonctions.get(nom)?.exportee);
    expect(depenses.length).toBeGreaterThan(0);
    const fautes: string[] = [];
    const importeurs = new Set<string>();
    for (const { rel, text } of corpus) {
      if (rel === MOTEUR) continue;
      const resout = (spec: string) => posix.normalize(posix.join(posix.dirname(rel), spec)).replace(/\.ts$/, '') === MOTEUR.replace(/\.ts$/, '');
      for (const m of text.matchAll(/import\s+\*\s+as\s+(\w+)\s+from\s+['"]([^'"]+)['"]/g)) if (resout(m[2])) fautes.push(`${rel} — import * as ${m[1]}`);
      const locaux: string[] = [];
      for (const m of text.matchAll(/(?:import|export)\s+(?:type\s+)?\{([^}]*)\}\s*from\s+['"]([^'"]+)['"]/g)) {
        if (!resout(m[2])) continue;
        for (const brut of m[1].split(',')) {
          const [nom, alias] = brut.trim().split(/\s+as\s+/);
          if (!depenses.includes(nom)) continue;
          if (m[0].startsWith('export')) fautes.push(`${rel} — ré-export de ${nom}`);
          else { locaux.push(alias ?? nom); importeurs.add(rel); }
        }
      }
      if (locaux.length) fautes.push(...proteges(rel, graphe({ rel, text }), locaux));
    }
    expect(importeurs.size).toBeGreaterThan(0);
    expect(fautes).toEqual([]);
  });

  it('la table couvre exactement les dépenses qui passent par la couture', () => {
    expect(Object.keys(DEPENSES).sort()).toEqual(derivees().sort());
  });

  it('une voie publique de plus vers un résolveur privé est repérée', () => {
    const texte = readFileSync(join(__dirname, posix.basename(PROGRESSION)), 'utf-8');
    const text = `${texte}\nexport function achatSansCouture(s, heros, geste) { return resoudreAchatDeProgression(s, heros, geste); }\n`;
    expect(proteges(PROGRESSION, graphe({ rel: PROGRESSION, text }), ['engineBuyCharAdvance', 'engineBuySkillAdvance', 'engineBuyTalent'])).toHaveLength(3);
  });

  for (const [nom, depense] of Object.entries(DEPENSES)) {
    it(`${nom} : refusée en combat (rien ne change, refus VISIBLE), passe hors combat`, () => {
      const h = heros();
      banc.setState({ battle: null, party: [h], pendingCascade: null, pendingRoundStart: null, journal: [] });
      banc.getState().lancerLaScene(testScene());
      banc.getState().lancerLeCombat('enc-mutants', undefined, { noSurprise: true });
      banc.abandonner();
      banc.setState({ possessions: [familier(h.id)] });
      const lire = () => structuredClone([cbt(h.id), banc.getState().possessions]);
      const avant = lire();
      depense(cbt(h.id));
      expect(lire()).toEqual(avant);
      expect(banc.getState().refus?.raison).toEqual({ motif: 'xpInCombat' });

      banc.setState({ battle: null, party: [{ ...heros(), id: h.id }], possessions: [familier(h.id)], journal: [] });
      depense(grp(h.id));
      expect(Math.min(grp(h.id).xp!, laBete().xp!)).toBeLessThan(5000);
    });
  }
});

describe('la composition du groupe ne change pas en combat (#2312)', () => {
  it('ajout, retrait et remplacement — les actions que l’hôte joue pour une intention d’invité — sont refusés', () => {
    const id = combat();
    const avant = structuredClone(banc.getState().party);
    const s = banc.getState();
    // En combat, le refus se dit à l'écran du geste (`refuserGeste`) : chaque geste le pose à neuf.
    for (const geste of [() => s.recruterLeHeros(engage('autre')), () => s.renvoyerLeHeros(id), () => s.remplacerLeHeros(id, engage(id))]) {
      banc.setState({ refus: null });
      geste();
      expect(banc.getState().refus?.raison).toEqual({ motif: 'partyInCombat' });
    }
    expect(banc.getState().party).toEqual(avant);
  });

  it('hors combat, la composition change', () => {
    const id = combat();
    banc.setState({ battle: null });
    banc.getState().renvoyerLeHeros(id);
    expect(banc.getState().party.some((h) => h.id === id)).toBe(false);
  });
});

describe('markActed relit l’état vivant (ramasserLObjet, #2312)', () => {
  for (const eff of [{ type: 'giveTrapping', objet: { id: 'tromblon' } }, effetDArgentDuGroupe({ gold: 1 })]) {
    it(`${eff.type} : l’approche en attente est scellée sur l’objet vivant`, () => {
      const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
      poserLInventaire(hero, hero.items ?? []);
      hero.pos = { x: 0, y: 0 };
      const scene = emptyScene('scene-test', 8, 8);
      scene.id = 'pickup-scene';
      scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } } as never);
      scene.entities.push({ id: 'corps', kind: 'prop', pos: { x: 1, y: 0 }, label: 'Cocher',
        usable: { actions: [{ id: 'fouiller', unique: true, flow: flowFromEffects([eff as never]) }] } } as never);
      const bh: Combatant = structuredClone(hero);
      bh.approachMoves = [{ from: { x: 0, y: 3 }, to: { x: 0, y: 0 } }];
      const battle = { combatants: [bh], order: [bh.id], turn: 0, round: 1, action: null, selectedSpellId: null,
        reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState;
      banc.setState({ party: [hero], scene, mode: 'battle', battle, flags: {} });
      banc.getState().ramasserLObjet('corps', 'fouiller:eff:0');
      const vivant = cbt(bh.id);
      expect(vivant).not.toBe(bh);
      expect(banc.getState().battle!.acted).toBe(true);
      expect(vivant.approachMoves).toBeUndefined();
    });
  }
});
