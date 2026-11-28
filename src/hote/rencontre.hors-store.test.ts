/**
 * LA RENCONTRE JOUÉE JUSQU'À SON ISSUE (#4829) : en cadence `auto`, un seul appel mène la rencontre d'un combat direct à
 * la sortie de son écran de fin et rend son issue : le vainqueur, le groupe rendu à l'exploration, les lots que ses
 * héros ont laissés au sol, le Destin perdu par héros. Deux rencontres ouvertes par un même hôte (#4862) : une seule
 * partie est branchée, chaque entrée d'une partie la branche, et la partie suspendue garde son état, ses jetons en vol,
 * son tirage, sa cadence, ses règles maison et ses écoutes.
 */
import { describe, it, expect } from 'vitest';
import { ouvrirLeLancement, type PartieOuverte } from './partie';
import { jouerLaRencontre, type IssueDeRencontre, type RencontreClose } from './rencontre';
import { buildScene, type EncounterSpec } from '../noyau/mapSpec';
import { PLAFOND_DE_REPRISES } from '../noyau/horlogeVirtuelle';
import type { CustomStatblock } from '../engine/statblock';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { estUneVraieArme, itemFromTrappingById, recomputeLoadout } from '../engine/items';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { chebyshev } from '../engine/grid';
import { REPORT_DE_COMBATTANT } from '../engine/persistence';
import { EVT, fenetreDuJeu, footprintN, type Cadence, type Combatant } from '../noyau/index';
import { cadence } from '../engine/cadence';
import { ruleOverrides } from '../engine/policy';

/** Un héros du groupe au profil `cc` en Capacité de Combat et de Tir, qui porte les objets `trappings`. */
function heros(id: string, cc: number, trappings: readonly string[], over: Partial<Combatant> = {}): Combatant {
  const h = combattantDeTest({
    id, label: id, kind: 'heros',
    characteristics: { 'capacite-de-combat': cc, 'capacite-de-tir': cc, endurance: 40, force: 40 },
    fate: 2,
    items: trappings.map((t) => itemFromTrappingById(t, idsDeTest)!),
    ...over,
  });
  recomputeLoadout(h);
  return h;
}

/** La rencontre `id` des créatures `ennemis`, à l'est de l'arène. */
const rencontre = (id: string, ennemis: readonly string[]): EncounterSpec => ({ id, enemies: ennemis.map((creature, i) => ({ creature: { id: creature }, pos: { x: 11, y: 2 + 2 * i } })) });

/** Ouvre en cadence `cadence` le combat direct du `groupe` contre la première des `rencontres` d'une arène en plein
 *  jour. */
function ouvrir(graine: number, groupe: Combatant[], ennemis: readonly string[], cadence: Cadence = 'auto', rencontres: EncounterSpec[] = [rencontre('rencontre', ennemis)]) {
  return ouvrirLeLancement({ graine, regles: {}, cadence, desFixes: false }, () => ({
    party: groupe, projet: null, combatDirect: rencontres[0].id,
    scene: buildScene({ id: 'arene', label: 'Arène', size: [14, 8], terrain: 'herbe', heroStart: [2, 4], ambientLight: 'jour', encounters: rencontres }),
  }), () => {});
}

/** Joue la rencontre ouverte jusqu'à son issue ; rend l'issue, le groupe d'avant la rencontre et l'état d'après, la
 *  partie fermée. */
function jouer(o: ReturnType<typeof ouvrir>) {
  try {
    const avant = structuredClone(o.partie.etat().party);
    const issue = jouerLaRencontre(o, o.lancement);
    return { issue, avant, apres: o.partie.etat() };
  } finally {
    o.partie.fermer();
  }
}

/** L'issue close d'une rencontre, ou l'échec qui dit son impasse. */
function close(issue: IssueDeRencontre): RencontreClose {
  if (issue.issue === 'impasse') throw new Error(`rencontre en impasse sur la fenêtre ${issue.fenetre}`);
  return issue;
}

/** Les champs que la couture de retour garde à la rencontre (`REPORT_DE_COMBATTANT`, `sort: false`). */
const CHAMPS_DE_RENCONTRE = Object.entries(REPORT_DE_COMBATTANT).flatMap(([champ, r]) => (r.sort === false ? [champ as keyof Combatant] : []));

describe('jouerLaRencontre (#4829)', () => {
  it('mène un combat direct à la victoire et sort de son écran de fin : le groupe rendu à l’exploration, sans rien de la rencontre', () => {
    const { issue, avant, apres } = jouer(ouvrir(1, [heros('h1', 60, ['epee-batarde']), heros('h2', 60, ['epee-batarde'])], ['jeune-gobelin']));
    const r = close(issue);
    expect(r.issue).toBe('victoire');
    expect([apres.battle, apres.mode, apres.pendingVictory], 'la rencontre n’est pas close').toEqual([null, 'exploration', null]);
    expect(r.groupe.map((h) => h.id)).toEqual(['h1', 'h2']);
    for (const h of r.groupe) {
      const a = avant.find((x) => x.id === h.id)!;
      for (const champ of CHAMPS_DE_RENCONTRE) expect(h[champ], `${h.id}.${champ} sort de la rencontre`).toEqual(a[champ]);
    }
  });

  it('liste par porteur le lot qu’un héros a laissé au sol : le javelot lancé, et le décor qui le montre', () => {
    const o = ouvrir(1, [heros('h1', 60, ['javelot', 'epee-batarde']), heros('h2', 60, ['epee-batarde'])], ['jeune-gobelin']);
    const javelot = o.partie.etat().party[0].items!.find((i) => i.trappingId === 'javelot')!;
    const { issue, apres } = jouer(o);
    const { auSol, groupe } = close(issue);
    expect(auSol.map((l) => [l.porteur, l.objets.map((i) => i.uid)])).toEqual([['h1', [javelot.uid]]]);
    expect(apres.objetsAuSol[auSol[0].decor].map((i) => i.uid), 'le décor ne montre pas le lot').toEqual([javelot.uid]);
    expect(groupe[0].items!.some((i) => i.uid === javelot.uid), 'le javelot au sol est resté au héros').toBe(false);
  });

  it('trace le Destin que chaque héros a perdu pendant la rencontre (« Meurs un autre jour », LDB 17 l.31)', () => {
    // h1 entre mourant, sa mort lente se résout par son Destin au franchissement du Round. LDB 18 l.34
    const mourant = { wounds: { current: 0, max: 10 } as Combatant['wounds'], conditions: [{ id: 'inconscient', value: 1 }], criticalWounds: 9 };
    const { issue } = jouer(ouvrir(4, [heros('h1', 30, [], mourant), heros('h2', 70, ['epee-batarde'], { wounds: { current: 40, max: 40 } as Combatant['wounds'] })], ['troll']));
    const { destinDepense, groupe } = close(issue);
    expect(destinDepense).toEqual({ h1: 1, h2: 0 });
    expect(groupe.map((h) => h.fate)).toEqual([1, 2]);
  });

  it('une défaite se clôt aussi : le groupe rendu, la sortie de l’écran de défaite jouée', () => {
    const { issue, apres } = jouer(ouvrir(1, [heros('h1', 30, [], { wounds: { current: 1, max: 10 } as Combatant['wounds'] })], ['troll']));
    expect(close(issue).issue).toBe('defaite');
    expect(apres.battle).toBeNull();
  });

  it('une rencontre que sa victoire enchaîne sur une autre (`onVictory`) se clôt, et un nouvel appel joue la suivante', () => {
    const o = ouvrir(1, [heros('h1', 60, ['epee-batarde']), heros('h2', 60, ['epee-batarde'])], [], 'auto', [
      { ...rencontre('r1', ['jeune-gobelin']), onVictory: { kind: 'effet', effet: { type: 'startCombat', encounter: { id: 'r2' } } } },
      rencontre('r2', ['jeune-gobelin']),
    ]);
    try {
      expect(close(jouerLaRencontre(o, o.lancement)).issue).toBe('victoire');
      expect(o.partie.etat().battle?.over, 'la rencontre suivante n’est pas ouverte').toBeNull();
      expect(close(jouerLaRencontre(o)).issue).toBe('victoire');
      expect(o.partie.etat().battle).toBeNull();
    } finally {
      o.partie.fermer();
    }
  });

  it('hors de la cadence `auto`, la rencontre s’arrête en impasse au tour du héros, que l’hôte joue', () => {
    const { issue, apres } = jouer(ouvrir(1, [heros('h1', 60, ['epee-batarde'])], ['jeune-gobelin'], 'manuel'));
    expect(issue).toEqual({ issue: 'impasse', fenetre: null });
    expect(apres.battle?.over, 'témoin : le combat dure').toBeNull();
  });

  it('sans rencontre ouverte, l’appel se refuse en `validation`', () => {
    const o = ouvrirLeLancement({ graine: 1, regles: {}, cadence: 'auto', desFixes: false }, () => ({ party: [heros('h1', 30, [])], projet: null, scene: buildScene({ id: 'arene', label: 'Arène', size: [6, 6], heroStart: [2, 2] }) }), () => {});
    try {
      expect(() => jouerLaRencontre(o, o.lancement)).toThrow(expect.objectContaining({ categorie: 'validation', message: 'aucune rencontre ouverte' }));
    } finally {
      o.partie.fermer();
    }
  });
});

it('rejoue la graine 1028 du roguelite : les cavaliers fuient par un trajet continu et la rencontre se termine (#5098)', () => {
  const profils = [
    { cc: 58, force: 36, endurance: 50, initiative: 42, agilite: 32, fm: 39, fatigue: 3, brise: 2, sort: 3, max: 17, actuel: 13 },
    { cc: 50, force: 35, endurance: 24, initiative: 55, agilite: 39, fm: 54, fatigue: 4, brise: 0, sort: 4, max: 12, actuel: 12 },
    { cc: 57, force: 28, endurance: 36, initiative: 43, agilite: 47, fm: 45, fatigue: 2, brise: 2, sort: 4, max: 12, actuel: 12 },
  ];
  const cavaliers = profils.map((p, i) => {
    const id = `cavalier-${i + 1}`;
    const c = combattantDeTest({
      id, label: id, kind: 'heros',
      characteristics: {
        'capacite-de-combat': p.cc, force: p.force, endurance: p.endurance,
        initiative: p.initiative, agilite: p.agilite, 'force-mentale': p.fm,
      },
      conditions: [{ id: 'extenue', value: p.fatigue }, ...(p.brise ? [{ id: 'brise' as const, value: p.brise }] : [])],
      fate: p.sort,
      items: [{
        uid: `arme-${id}`, label: 'Épée', kind: 'melee', damage: { plusBF: true, flat: 4 },
        qualities: [], enc: 1, equipped: true,
      }],
    });
    c.wounds = blessuresDeBase(p.max, p.actuel, c);
    recomputeLoadout(c);
    return c;
  });
  const monture: CustomStatblock = {
    type: 'statblock', label: 'Destrier',
    char: { M: 7, 'capacite-de-combat': 35, force: 45, endurance: 35, initiative: 20, agilite: 30, intelligence: 10, 'force-mentale': 10, sociabilite: 30, B: 22 },
    traits: [
      { id: 'arme', value: 7 }, { id: 'dresse-dompte' }, { id: 'dresse-guerre' }, { id: 'dresse-monture' },
      { id: 'foulee' }, { id: 'nerveux' }, { id: 'taille', arg: 'grande' },
    ],
  };
  const zombie: CustomStatblock = {
    type: 'statblock', label: 'Zombie',
    char: { M: 4, 'capacite-de-combat': 15, force: 30, endurance: 30, initiative: 5, agilite: 10, dexterite: 15, B: 12 },
    traits: [
      { id: 'arme', value: 7 }, { id: 'fabrique' }, { id: 'infravision' }, { id: 'insensible-a-la-douleur' },
      { id: 'instable' }, { id: 'mort-vivant' }, { id: 'peur', value: 2 },
    ],
  };
  const scene = buildScene({
    id: 'arene', label: 'Poursuite au crépuscule', size: [6, 15], heroStart: [4, 11], ambientLight: 'crepuscule',
    encounters: [{ id: 'rencontre', enemies: [1, 3, 4].map((x) => ({ statblock: zombie, pos: { x, y: 1 }, facing: 'S' })) }],
  });
  const o = ouvrirLeLancement(
    { graine: 1028, regles: { 'armure-regles-rapides': true }, cadence: 'auto', desFixes: false },
    () => ({ party: cavaliers, projet: null, scene }),
    () => {},
  );
  try {
    for (const c of cavaliers) o.partie.etat().ajouterLaPossession({
      ownerId: c.id, nature: 'bete', ref: { custom: monture }, location: { kind: 'avec-le-groupe' }, items: [],
    });
    o.partie.etat().lancerLeCombat('rencontre');
    const debut = o.partie.relever();
    const lancement = { ...debut, evenements: [...o.lancement.evenements, ...debut.evenements] };
    const combattants = o.partie.etat().battle!.combatants;
    expect(combattants.filter((c) => c.riderId).map((c) => footprintN(c))).toEqual([2, 2, 2]);
    const ids = new Set(cavaliers.map((c) => c.id));
    const position = new Map(combattants.filter((c) => ids.has(c.id)).map((c) => [c.id, { ...c.pos! }]));
    let trajets = 0;
    const oEcoute = {
      ...o,
      jetons: {
        ...o.jetons,
        reprendre(id: number) {
          const resultat = o.jetons.reprendre(id);
          for (const e of resultat.evenements) {
            if (e.type !== 'emis' || e.evt !== EVT.ANIM_MOVE || !ids.has(e.payload.id)) continue;
            const { id: cavalier, path } = e.payload;
            expect(path[0], `départ annoncé de ${cavalier}`).toEqual(position.get(cavalier));
            expect(path.length).toBeGreaterThan(1);
            expect(path.slice(1).every((caseSuivante, i) => chebyshev(path[i], caseSuivante) === 1), `trajet de ${cavalier}`).toBe(true);
            trajets++;
          }
          for (const c of o.partie.etat().battle?.combatants ?? []) {
            if (ids.has(c.id) && c.pos) position.set(c.id, { ...c.pos });
          }
          return resultat;
        },
      },
    };
    close(jouerLaRencontre(oEcoute, lancement));
    expect(trajets).toBeGreaterThan(0);
    expect(o.partie.etat().battle).toBeNull();
  } finally {
    o.partie.fermer();
  }
});

describe('banc de la bataille automatique à 15 contre 15 (#5098, #5203)', () => {
  it.each([1, 2, 3])('joue la bataille à la graine %i sous le plafond de reprises', (graine) => {
    const effectif = 15;
    const groupe = Array.from({ length: effectif }, (_, i) => {
      const id = `h${i + 1}`;
      return heros(id, 60, [], {
        items: [{
          uid: `arme-${id}`, label: 'Épée de la bande', kind: 'melee', damage: { plusBF: true, flat: 5 },
          qualities: [], enc: 1, equipped: true,
        }],
      });
    });
    // Le banc déploie les adversaires comme des ennemis de scène portant un statbloc humain (#5199).
    const statblock: CustomStatblock = {
      type: 'statblock',
      label: 'Brigand',
      char: { 'capacite-de-combat': 40, force: 40, endurance: 40, initiative: 30, agilite: 30, 'force-mentale': 30, M: 4, B: 12 },
      traits: [{ id: 'arme', value: 8 }],
    };
    const adversaires: EncounterSpec = {
      id: 'bataille',
      enemies: Array.from({ length: effectif }, (_, i) => ({ statblock, pos: { x: 7, y: i + 1 } })),
    };
    const o = ouvrirLeLancement({ graine, regles: {}, cadence: 'auto', desFixes: false }, () => ({
      party: groupe,
      projet: null,
      combatDirect: adversaires.id,
      scene: buildScene({
        id: 'arene-bataille',
        label: 'Arène de bataille',
        size: [18, 18],
        terrain: 'herbe',
        heroStart: [2, 1],
        ambientLight: 'jour',
        encounters: [adversaires],
      }),
    }), () => {});
    try {
      const combattants = o.partie.etat().battle?.combatants ?? [];
      expect(combattants).toHaveLength(2 * effectif);
      expect(combattants.filter((c) => c.kind === 'heros')).toHaveLength(effectif);
      expect(combattants.filter((c) => c.kind === 'ennemi')).toHaveLength(effectif);
      expect(combattants.filter((c) => footprintN(c) !== 1).map((c) => c.id)).toEqual([]);
      expect(combattants.filter((c) => !c.weapons.some(estUneVraieArme)).map((c) => c.id)).toEqual([]);
      const places = combattants.flatMap(({ pos }) => pos ? [`${pos.x},${pos.y},${pos.z ?? 0}`] : []);
      expect(new Set(places).size).toBe(2 * effectif);

      let total = 0;
      let maximum = 0;
      const debut = performance.now();
      const { issue } = close(jouerLaRencontre(o, o.lancement, (reprises) => {
        total += reprises;
        maximum = Math.max(maximum, reprises);
      }));
      const duree = performance.now() - debut;
      const apres = o.partie.etat();
      expect([apres.battle, apres.mode, apres.pendingVictory]).toEqual([null, 'exploration', null]);
      console.info(`[banc 15 contre 15] graine ${graine} · ${issue} · ${duree.toFixed(0)} ms · ${total} reprises · maximum par jouer ${maximum}/${PLAFOND_DE_REPRISES}`);
      expect(maximum).toBeGreaterThan(0);
      expect(maximum).toBeLessThan(PLAFOND_DE_REPRISES);
    } finally {
      o.partie.fermer();
    }
  });
});

/** Le groupe de deux héros d'épée de la rencontre contre un jeune gobelin. */
const groupe = () => [heros('h1', 45, ['epee-batarde']), heros('h2', 45, ['epee-batarde'])];

/** Joue la rencontre ouverte de `o` jusqu'à son issue ; rend l'issue et le journal du combat, tirages compris. */
function jouerEtRelever(o: PartieOuverte): { issue: IssueDeRencontre; combat: unknown[] } {
  let combat: unknown[] = [];
  const desabonner = o.partie.abonner((e) => { if (e.battle) combat = [...e.battle.log]; });
  try {
    return { issue: jouerLaRencontre(o, o.lancement), combat };
  } finally {
    desabonner();
  }
}

/** La rencontre du groupe `g` à la graine `graine` jouée seule, partie ouverte puis fermée. */
function seule(graine: number, g: ReturnType<typeof groupe>) {
  const o = ouvrir(graine, structuredClone(g), ['jeune-gobelin']);
  try {
    return jouerEtRelever(o);
  } finally {
    o.partie.fermer();
  }
}

describe('deux parties ouvertes, une branchée (#4862)', () => {
  it('une rencontre laissée en vol reprend après qu’une autre a été jouée, comme si elle avait été jouée seule', () => {
    const [groupeA, groupeB] = [groupe(), groupe()];
    const [temoinA, temoinB] = [seule(3, groupeA), seule(8, groupeB)];
    const a = ouvrir(3, structuredClone(groupeA), ['jeune-gobelin']);
    const b = ouvrir(8, structuredClone(groupeB), ['jeune-gobelin']);
    try {
      expect(temoinA.combat, 'témoin : les deux graines tirent autrement').not.toEqual(temoinB.combat);
      expect(jouerEtRelever(b), 'la rencontre jouée pendant que l’autre est en vol').toEqual(temoinB);
      expect(jouerEtRelever(a), 'la rencontre reprise').toEqual(temoinA);
    } finally {
      a.partie.fermer();
      b.partie.fermer();
    }
  });

  it('chaque partie, branchée, retrouve sa cadence et ses règles maison ; suspendue sur sa fenêtre, rien ne la touche', () => {
    const a = ouvrir(1, groupe(), ['jeune-gobelin'], 'manuel');
    const etatDeA = a.partie.etat();
    const fenetreDeA = fenetreDuJeu(etatDeA)?.cle ?? null;
    const b = ouvrirLeLancement({ graine: 2, regles: { 'magie-vdm-incantation': true }, cadence: 'auto', desFixes: false }, () => ({
      party: groupe(), projet: null, scene: buildScene({ id: 'arene', label: 'Arène', size: [6, 6], heroStart: [2, 2] }),
    }), () => {});
    try {
      expect([cadence(), ruleOverrides()]).toEqual(['auto', { 'magie-vdm-incantation': true }]);
      expect(a.partie.etat(), 'la partie suspendue a changé').toBe(etatDeA);
      expect([cadence(), ruleOverrides(), fenetreDuJeu(a.partie.etat())?.cle ?? null]).toEqual(['manuel', {}, fenetreDeA]);
      expect(a.partie.relever(), 'la partie suspendue a capté les événements de l’autre').toEqual({ issue: 'appliquee', evenements: [], journal: [] });
      b.partie.etat();
      a.partie.fermer();
      expect([cadence(), b.partie.relever().issue], 'fermer la partie suspendue débranche l’autre').toEqual(['auto', 'appliquee']);
    } finally {
      b.partie.fermer();
    }
  });

  it('une partie ne se branche pas pendant l’appel d’une autre', () => {
    const a = ouvrir(1, groupe(), ['jeune-gobelin'], 'manuel');
    const b = ouvrir(2, groupe(), ['jeune-gobelin'], 'manuel');
    try {
      a.partie.abonner(() => b.partie.etat());
      expect(() => a.partie.reprendreLaCadence()).toThrow(/pendant l’appel d’une autre/);
    } finally {
      a.partie.fermer();
      b.partie.fermer();
    }
  });
});
