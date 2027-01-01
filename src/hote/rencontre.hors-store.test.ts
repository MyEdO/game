/**
 * LA RENCONTRE JOUÉE JUSQU'À SON ISSUE (#4829) : en cadence `auto`, un seul appel mène la rencontre d'un combat direct à
 * la sortie de son écran de fin et rend son issue : le vainqueur, le groupe rendu à l'exploration, les lots que ses
 * héros ont laissés au sol, le Destin perdu par héros. Deux rencontres ouvertes par un même hôte (#4862) : une seule
 * partie est branchée, chaque entrée d'une partie la branche, et la partie suspendue garde son état, ses jetons en vol,
 * son tirage, sa cadence, ses règles maison et ses écoutes.
 */
import { describe, it, expect } from 'vitest';
import { ouvrirLeLancement, type PartieOuverte } from './partie';
import { JEU_DE_TEST } from '../noyau/banc.testkit';
import { reglerUnePreference } from './preferences';
import { choisirSansJoueur, jouerLaRencontre, rencontreParReprise, type EcouteDeLaRencontre, type IssueDeRencontre, type RencontreClose } from './rencontre';
import { buildScene, type EncounterSpec } from '../noyau/mapSpec';
import type { CustomStatblock } from '../engine/statblock';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { groupeAuSeuilDeCorruption, heros, poserLHorreurDeTest, HORREUR_DE_TEST } from '../noyau/herosDeRencontre.testkit';
import { chebyshev } from '../engine/grid';
import { REPORT_DE_COMBATTANT } from '../engine/persistence';
import { EVT, fenetreDuJeu, footprintN, type Cadence, type Combatant, type ResultatDeLAppel } from '../noyau/index';
import { cadence } from '../engine/cadence';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { poserLesBlessures } from '../engine/characteristics';

/** La rencontre `id` des créatures `ennemis`, à l'est de l'arène. */
const rencontre = (id: string, ennemis: readonly string[]): EncounterSpec => ({ id, enemies: ennemis.map((creature, i) => ({ creature: { id: creature }, pos: { x: 11, y: 2 + 2 * i } })) });

/** Ouvre en cadence `cadence` le combat direct du `groupe` contre la première des `rencontres` d'une arène en plein
 *  jour. */
function ouvrir(graine: number, groupe: Combatant[], ennemis: readonly string[], cadence: Cadence = 'auto', rencontres: EncounterSpec[] = [rencontre('rencontre', ennemis)]) {
  return ouvrirLeLancement({ graine, regles: {}, cadence, desFixes: false }, JEU_DE_TEST, () => ({
    party: groupe, projet: null, combatDirect: rencontres[0].id,
    scene: buildScene({ id: 'arene', label: 'Arène', size: [14, 8], terrain: 'herbe', heroStart: [2, 4], ambientLight: 'jour', encounters: rencontres }),
  }), () => {});
}

/** Joue la rencontre ouverte jusqu'à son issue ; rend l'issue, le groupe d'avant la rencontre et l'état d'après, la
 *  partie fermée. */
function jouer(o: ReturnType<typeof ouvrir>, ecoute?: EcouteDeLaRencontre) {
  try {
    const avant = structuredClone(o.partie.etat().party);
    const issue = jouerLaRencontre(o, [o.lancement], ecoute);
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

  it('menée par à-coups, elle cède la main en chemin et finit sur la même issue (MyEdO/game#7689)', () => {
    const groupe = [heros('h1', 60, ['epee-batarde'])];
    const duneTraite = jouer(ouvrir(1, structuredClone(groupe), ['jeune-gobelin'])).issue;
    const o = ouvrir(1, groupe, ['jeune-gobelin']);
    try {
      const travail = rencontreParReprise(o, [o.lancement], {});
      let cede = 0;
      let pas = travail.next();
      for (; !pas.done; pas = travail.next()) cede++;
      expect(cede).toBeGreaterThan(1);
      expect(pas.value).toEqual(duneTraite);
    } finally {
      o.partie.fermer();
    }
  });

  it('liste par porteur le lot qu’un héros a laissé au sol : le javelot lancé, et le décor qui le montre', () => {
    const o = ouvrir(1, [heros('h1', 60, ['javelot', 'epee-batarde']), heros('h2', 60, ['epee-batarde'])], ['rat-geant']);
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
      expect(close(jouerLaRencontre(o, [o.lancement])).issue).toBe('victoire');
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

  /** Un héros et un gobelin qu'un mur sépare, joués jusqu'à l'issue ; `brise` : les pions Brisé du héros. */
  const parUnMur = (brise: number) => {
    const o = ouvrirLeLancement({ graine: 1, regles: {}, cadence: 'auto', desFixes: false }, JEU_DE_TEST, () => ({
      party: [{ ...heros('h1', 60, ['epee-batarde']), conditions: brise ? [{ id: 'brise', value: brise }] : [] }], projet: null, combatDirect: 'rencontre',
      scene: buildScene({
        id: 'arene', label: 'Arène', size: [14, 8], terrain: 'herbe', heroStart: [2, 4], ambientLight: 'jour', encounters: [rencontre('rencontre', ['jeune-gobelin'])],
        walls: Array.from({ length: 8 }, (_, y) => ({ x: 6, y, side: 'E' as const })),
      }),
    }), () => {});
    return jouer(o);
  };

  it('une rencontre où plus rien n’avance s’arrête en impasse au bout de vingt rounds : un mur sépare les camps (MyEdO/game#6676)', () => {
    const { issue, apres } = parUnMur(0);
    expect(issue).toEqual({ issue: 'impasse', fenetre: null });
    expect([apres.battle?.round, apres.battle?.over]).toEqual([21, null]);
  });

  it('un combattant Brisé s’en remet par ses Tests : ses rounds ne comptent pas dans l’enlisement (LDB 16 l.52 ; MyEdO/game#6676)', () => {
    const { issue, apres } = parUnMur(40);
    expect(issue.issue).toBe('impasse');
    expect(apres.battle!.round).toBeGreaterThan(21);
    expect(apres.battle!.combatants.some((c) => c.conditions.some((x) => x.id === 'brise')), 'plus personne de Brisé à l’arrêt').toBe(false);
  });

  it('sans rencontre ouverte, l’appel se refuse en `validation`', () => {
    const o = ouvrirLeLancement({ graine: 1, regles: {}, cadence: 'auto', desFixes: false }, JEU_DE_TEST, () => ({ party: [heros('h1', 30, [])], projet: null, scene: buildScene({ id: 'arene', label: 'Arène', size: [6, 6], heroStart: [2, 2] }) }), () => {});
    try {
      expect(() => jouerLaRencontre(o, [o.lancement])).toThrow(expect.objectContaining({ categorie: 'validation', message: 'aucune rencontre ouverte' }));
    } finally {
      o.partie.fermer();
    }
  });
});

describe('l’hôte écoute la rencontre et répond à ses choix sans défaut (#4904)', () => {
  poserLHorreurDeTest();

  it('chaque résultat que la rencontre reçoit passe par l’écoute, dans l’ordre, avant ses jetons', () => {
    const o = ouvrir(1, [heros('h1', 60, ['epee-batarde']), heros('h2', 60, ['epee-batarde'])], ['jeune-gobelin']);
    const programmes: ResultatDeLAppel[] = [];
    const ecoutes: ResultatDeLAppel[] = [];
    const tenue = { ...o, jetons: { ...o.jetons, programmes: (r: ResultatDeLAppel) => { programmes.push(r); expect(ecoutes[ecoutes.length - 1], 'un résultat repris avant d’être écouté').toBe(r); return o.jetons.programmes(r); } } };
    try {
      close(jouerLaRencontre(tenue, [o.lancement], { ecouter: (r) => { ecoutes.push(r); } }));
    } finally {
      o.partie.fermer();
    }
    expect(ecoutes[0]).toBe(o.lancement);
    expect(ecoutes).toEqual(programmes);
    expect(ecoutes.some((r) => r.evenements.some((e) => e.type === 'emis' && e.evt === EVT.ANIM_ATTACK)), 'l’écoute ne voit aucun coup').toBe(true);
  });

  it('« Je te renie ! » ouvert : la rencontre joue le choix sans joueur (`choisirSansJoueur`), puis va à son issue ; sans réponse, elle s’arrête en impasse sur cette fenêtre', () => {
    const vues: string[] = [];
    const repondu = jouer(ouvrir(2, groupeAuSeuilDeCorruption(), [HORREUR_DE_TEST]), {
      choisir: (f, e) => { vues.push(f.etape?.kind ?? f.cle); return choisirSansJoueur(f, e); },
    });
    expect(vues, 'la fenêtre du renoncement ne s’est pas ouverte').toContain('renierLaMutation');
    expect(close(repondu.issue).issue).toBe('victoire');
    expect(repondu.apres.party.find((h) => h.id === 'h1')!.mutations ?? [], 'la mutation n’est pas venue').not.toHaveLength(0);

    expect(jouer(ouvrir(2, groupeAuSeuilDeCorruption(), [HORREUR_DE_TEST])).issue).toEqual({ issue: 'impasse', fenetre: 'cascade' });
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
      id, label: id, camp: 'groupe',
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
    poserLesBlessures(c, blessuresDeBase(p.max, p.actuel, c));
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
    JEU_DE_TEST,
    () => ({ party: cavaliers, projet: null, scene }),
    () => {},
  );
  try {
    for (const c of cavaliers) o.partie.etat().ajouterLaPossession({
      ownerId: c.id, nature: 'bete', ref: { custom: monture }, location: { kind: 'avec-son-proprietaire' }, items: [],
    });
    o.partie.etat().lancerLeCombat('rencontre');
    const debut = o.partie.relever();
    const combattants = o.partie.etat().battle!.combatants;
    expect(combattants.filter((c) => c.riderId).map((c) => footprintN(c))).toEqual([2, 2, 2]);
    const ids = new Set(cavaliers.map((c) => c.id));
    const position = new Map(combattants.filter((c) => ids.has(c.id)).map((c) => [c.id, { ...c.pos! }]));
    let trajets = 0;
    const ecouter = (resultat: ResultatDeLAppel) => {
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
    };
    close(jouerLaRencontre(o, [o.lancement, debut], { ecouter }));
    expect(trajets).toBeGreaterThan(0);
    expect(o.partie.etat().battle).toBeNull();
  } finally {
    o.partie.fermer();
  }
});

/** Le groupe de deux héros d'épée de la rencontre contre un jeune gobelin. */
const groupe = () => [heros('h1', 45, ['epee-batarde']), heros('h2', 45, ['epee-batarde'])];

/** Joue la rencontre ouverte de `o` jusqu'à son issue ; rend l'issue et le journal du combat, tirages compris. */
function jouerEtRelever(o: PartieOuverte): { issue: IssueDeRencontre; combat: unknown[] } {
  let combat: unknown[] = [];
  const desabonner = o.partie.abonner((e) => { if (e.battle) combat = [...e.battle.log]; });
  try {
    return { issue: jouerLaRencontre(o, [o.lancement]), combat };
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
    const b = ouvrirLeLancement({ graine: 2, regles: { 'magie-vdm-incantation': true }, cadence: 'auto', desFixes: false }, JEU_DE_TEST, () => ({
      party: groupe(), projet: null, scene: buildScene({ id: 'arene', label: 'Arène', size: [6, 6], heroStart: [2, 2] }),
    }), () => {});
    try {
      expect([cadence(), catalogueDuProcessus().composition.regles]).toEqual(['auto', { 'magie-vdm-incantation': true }]);
      expect(a.partie.etat(), 'la partie suspendue a changé').toBe(etatDeA);
      expect([cadence(), catalogueDuProcessus().composition.regles, fenetreDuJeu(a.partie.etat())?.cle ?? null]).toEqual(['manuel', {}, fenetreDeA]);
      expect(a.partie.relever(), 'la partie suspendue a capté les événements de l’autre').toEqual({ issue: 'appliquee', evenements: [], journal: [] });
      b.partie.etat();
      a.partie.fermer();
      expect([cadence(), b.partie.relever().issue], 'fermer la partie suspendue débranche l’autre').toEqual(['auto', 'appliquee']);
    } finally {
      b.partie.fermer();
    }
  });

  it('la cadence que le joueur choisit dans une partie vaut aussi pour la partie suspendue (#7875)', () => {
    const a = ouvrir(1, groupe(), ['jeune-gobelin'], 'manuel');
    const b = ouvrir(2, groupe(), ['jeune-gobelin'], 'manuel');
    try {
      b.partie.etat();
      reglerUnePreference(null, 'combat-cadence', 'auto');
      a.partie.relever();
      expect(cadence()).toBe('auto');
    } finally {
      a.partie.fermer();
      b.partie.fermer();
      reglerUnePreference(null, 'combat-cadence', 'manuel');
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
