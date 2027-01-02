/**
 * #1117 L4 — la FIN DE COMBAT en BANDES : « une situation = une fenêtre ».
 *
 * Trois contrats :
 *  1. la CLÉ de bande est (kind, ENTRÉE DE RÈGLE) — l'Infection Mineure d'après Blessure critique
 *     (LDB 20 l.86, « sur un échec d'un Test de Résistance Très Facile (+60) après un combat où vous
 *     avez subi une Blessure critique ») et la Contagion d'une créature Infectée (LDB 20 l.25/l.51)
 *     sont DEUX entrées, et peuvent viser la MÊME maladie chez le MÊME personnage : deux étapes, deux ids ;
 *  2. la POSSESSION d'une bande à plusieurs porteurs est PARTAGÉE (`groupOwner`) — chaque siège tient
 *     SA rangée dans l'unique fenêtre d'Exposition à la Corruption ;
 *  3. les seuils de Corruption que doit une même bande (LDB 19 l.70, Test `corrompu`) tiennent en une fenêtre, aucun Test roulé
 *     en silence.
 */
import { projeterLesEtats } from '../engine/conditions';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { openCombatEndCascade } from './combat/finDeCombat';
import { combatEndBands } from './combatEndBands';
import { splitBandRows } from './nightBands';
import { setCadence } from '../engine/cadence';
import { createHero } from '../engine/character';
import { seedBattleRng } from './battleRng';
import { willAutoResolve } from './combatAuto';
import { deDeCombat } from './ouvertureDuTour.testkit';
import { initialNet } from './etat';
import { seatOwns } from './sieges';
import { modalOwnerOf } from './modalArbiter';
import { corruptionThreshold } from '../engine/corruption';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant } from '../engine/types';
import { jetsEnVue } from './jetsEnVue';

import { refLabel } from '../data';
import { nomDe } from '../engine/nom';
import { faitsDe } from '../engine/faits';
import { jetDe } from '../engine/journal.testkit';
import { draineEtapes } from './cascade.testkit';
import { corruptionDue, corruptionsDues, reniementDu, trancherLeReniement } from './corruptionDue.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const NET0 = initialNet();
const g = () => banc.getState();
const etapes = () => g().pendingCascade?.participants ?? [];
const bandes = (k: string) => etapes().filter((s) => s.kind === k);

/** Combat RÉEL à deux sièges (calque `sequence-possession.hors-store.test.ts`) : le siège 1 possède les héros
 *  d'indice `invites`, l'hôte (siège 0) garde les autres. Tous les ennemis sauf le premier sont morts. */
function setupCoop(opts: { heros?: number; invites?: number[] } = {}): { H: Combatant[]; E: Combatant[] } {
  const n = opts.heros ?? 1;
  const party = Array.from({ length: n }, (_, i) =>
    createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: `H${i}`, seed: i + 1 }));
  banc.setState({ party });
  g().lancerLaScene(testScene());
  g().lancerLeCombat('enc-mutants');
  draineEtapes(g);
  g().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = g().battle!;
  const H = b.combatants.filter((c) => c.camp === 'groupe');
  const enemies = b.combatants.filter((c) => c.camp === 'ennemis');
  enemies.slice(1).forEach((e) => (e.dead = true));
  const E = enemies.slice(0, 1);
  H.forEach((h, i) => (h.pos = { x: 10, y: 10 + i }));
  E.forEach((e, i) => (e.pos = { x: 11 + i, y: 10 }));
  const ownership: Record<string, number> = {};
  for (const i of opts.invites ?? []) ownership[H[i].id] = 1;
  banc.setState({ battle: { ...b, log: [] }, journal: [], pendingCascade: null, suspendedCascades: [], pendingLogQueue: [] } as never);
  banc.setState({ net: { ...NET0, mode: 'hote', mySeat: 0, slots: [0, 1, 0, 0], ownership } } as never);
  return { H, E };
}

/** Pose l'issue de TOUTES les rangées de la bande courante (aucun dé : le contrat testé est la
 *  conséquence, pas le tirage), puis valide l'étape. */
function jouerBande(success: boolean): void {
  poserLaBande(success);
  g().jetValider('cascade');
}

/** Pose l'issue de TOUTES les rangées de la bande courante, sans la valider. */
function poserLaBande(success: boolean): void {
  const p = g().pendingCascade!;
  const cur = p.participants[p.cursor];
  banc.setState({
    pendingCascade: {
      ...p,
      participants: p.participants.map((s, i) => (i !== p.cursor ? s : {
        ...s,
        participants: (cur.participants ?? []).map((r) => ({ ...r, result: { roll: success ? 1 : 99, target: r.target ?? 0, sl: success ? 3 : -3, success } })),
      })),
    },
  } as never);
}

beforeEach(() => { seedBattleRng(4); });

describe('#1117 L4 — une bande par ENTRÉE DE RÈGLE (LDB 20 l.86 ≠ l.25/l.51)', () => {
  it('un héros à la fois blessé grièvement ET exposé à la même maladie reçoit DEUX bandes d’ids DISTINCTS', () => {
    const { H } = setupCoop({ heros: 1, invites: [0] });
    const c = g().battle!.combatants.find((x) => x.id === H[0].id)!;
    c.tookCriticalThisFight = true; // → Infection Mineure (LDB 20 l.86)
    c.diseaseExposure = [{ disease: 'infection-mineure' }] as Combatant['diseaseExposure']; // → Contagion (l.25/l.51)

    openCombatEndCascade(g, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });

    const vues = bandes('maladieDeFinDeCombat');
    expect(vues.length, 'DEUX entrées de règle = DEUX fenêtres').toBe(2);
    expect(new Set(vues.map((s) => s.id)).size, 'ids DISTINCTS — sinon la seconde fenêtre est injoignable').toBe(2);
    // Chaque bande porte UNE rangée, celle du héros — et chacune sait de quelle entrée elle vient.
    for (const b of vues) {
      expect(b.participants!.map((r) => r.id)).toEqual([H[0].id]);
      expect(b.participants![0].result, 'rien n’a été roulé : la rangée est à jouer').toBeNull();
    }
    expect(vues.map((b) => b.meta?.entry).sort()).toEqual(['contagion', 'infection']);
    expect(vues.map((b) => b.meta?.disease)).toEqual(['infection-mineure', 'infection-mineure']);
    const infection = refLabel('maladies', { id: 'infection-mineure' });
    // Titres composés par `stepPrecision` : sujet et parenthèse au catalogue, maladie lue à la donnée.
    expect(Object.fromEntries(vues.map((b) => [b.meta?.entry, b.label]))).toEqual({
      infection: `${infection} (Blessure critique)`,
      contagion: `Contagion (${infection})`,
    });
    expect(c.diseases ?? [], 'rien n’a été contracté en silence').toHaveLength(0);
  });

  it('la même entrée pour DEUX héros ne fait qu’UNE bande, à deux rangées', () => {
    const { H } = setupCoop({ heros: 2 });
    for (const h of H) g().battle!.combatants.find((x) => x.id === h.id)!.tookCriticalThisFight = true;

    openCombatEndCascade(g, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });

    const vues = bandes('maladieDeFinDeCombat');
    expect(vues.length).toBe(1);
    expect(vues[0].participants!.map((r) => r.id)).toEqual([H[0].id, H[1].id]);
    expect(vues[0].aggregate, 'jets INDÉPENDANTS').toBe('none');
  });

  it.each([[1, 'arrete'], [0, 'passe']] as const)('« L’essentiel » jette la bande entière d’un coup, et ne la rend qu’à qui peut rattraper sa perte (%i Chance, #7875)', (fortune, issue) => {
    setCadence('essentiel');
    const { H } = setupCoop({ heros: 2 });
    for (const h of H) {
      const c = g().battle!.combatants.find((x) => x.id === h.id)!;
      c.tookCriticalThisFight = true;
      c.fortune = c.id === H[0].id ? fortune : 0;
    }
    deDeCombat(100);
    openCombatEndCascade(g, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });
    banc.jusquA(() => false);
    const bandesEnJeu = g().pendingCascade?.participants.filter((st) => st.participants) ?? [];
    if (issue === 'arrete') {
      expect([bandesEnJeu.flatMap((st) => st.participants!.filter((r) => !r.result)), willAutoResolve(g())]).toEqual([[], false]);
      expect(jetsEnVue(g()).flatMap((j) => j.lignes).length, 'un seul écran, une ligne par Test').toBe(bandesEnJeu.flatMap((st) => st.participants!).length);
      draineEtapes(g);
      banc.jusquA(() => false);
    }
    expect([g().pendingCascade, g().party.map((h) => h.diseases?.length)]).toEqual([null, [1, 1]]);
  });

  /** CAS DISCRIMINANT de la clé : deux porteurs DIFFÉRENTS, la MÊME maladie, mais chacun par SON
   *  entrée de règle. Le filet d'id ne peut rien ici (les porteurs diffèrent, aucune collision) —
   *  seule la CLÉ (kind, entrée de règle) empêche la sur-bande : une fenêtre unique fondrait
   *  l'Infection post-critique et la Contagion en une seule « situation », qu'elles ne sont pas. */
  it('deux porteurs, MÊME maladie, entrées DIFFÉRENTES → deux bandes (la clé, pas le filet d’id)', () => {
    const { H } = setupCoop({ heros: 2 });
    const [a, b] = H.map((h) => g().battle!.combatants.find((x) => x.id === h.id)!);
    a.tookCriticalThisFight = true; // Infection Mineure (LDB 20 l.86)
    b.diseaseExposure = [{ disease: 'infection-mineure' }] as Combatant['diseaseExposure']; // Contagion (l.25/l.51)

    openCombatEndCascade(g, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });

    const vues = bandes('maladieDeFinDeCombat');
    expect(vues.length, 'deux entrées de règle = deux fenêtres, même sans collision d’id').toBe(2);
    expect(vues.map((s) => [s.meta?.entry, s.participants!.map((r) => r.id)]))
      .toEqual([['infection', [a.id]], ['contagion', [b.id]]]);
  });

  /** SONDE A promue : les rangées RÉELLES produites ci-dessus, repassées à la fabrique avec puis SANS
   *  leur discriminant d'entrée. C'est le seul test qui meurt si `entry` sort de la clé sans que le
   *  filet d'id le rattrape — et il MONTRE la sur-bande interdite (une fenêtre à deux rangées, qui
   *  poserait l'Infection post-critique et la Contagion comme une seule « situation »). */
  it('les MÊMES rangées, privées de leur `entry`, FONDENT en une seule fenêtre — la clé porte', () => {
    const { H } = setupCoop({ heros: 2 });
    const [a, b] = H.map((h) => g().battle!.combatants.find((x) => x.id === h.id)!);
    a.tookCriticalThisFight = true;
    b.diseaseExposure = [{ disease: 'infection-mineure' }] as Combatant['diseaseExposure'];
    openCombatEndCascade(g, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });

    // Reconstruit les étapes MONO dont les bandes sont issues (une par rangée), telles que la fabrique
    // les reçoit d'`openCombatEndCascade` ou d'une save.
    const monos = bandes('maladieDeFinDeCombat').flatMap((bd, i) => bd.participants!.map((r, j) => ({
      id: `m${i}${j}`, kind: bd.kind, stake: bd.stake, actorId: r.id, target: r.target ?? 40, rollLabel: 'Résistance',
      meta: { ...bd.meta, ...r.meta },
    })));
    expect(monos.length).toBe(2);

    const avec = combatEndBands(monos as never);
    const sans = combatEndBands(monos.map((m) => {
      const meta = { ...m.meta } as Record<string, unknown>;
      delete meta.entry;
      return { ...m, meta };
    }) as never);
    expect(avec.length, 'avec l’entrée de règle : deux fenêtres').toBe(2);
    expect(sans.length, 'sans elle : UNE fenêtre — la sur-bande que la clé interdit').toBe(1);
    expect(sans[0].participants!.length, 'et elle fondrait DEUX entrées de règle en une situation').toBe(2);
  });
});

describe('#1117 L4 (#1262 B7) — la bande d’Exposition à la Corruption est PARTAGÉE entre sièges', () => {
  it('deux héros de sièges DIFFÉRENTS → UNE fenêtre, une rangée chacun, possession de groupe', () => {
    const { H, E } = setupCoop({ heros: 2, invites: [1] });
    E[0].traits = [{ id: 'corruption', arg: 'mineure' }] as Combatant['traits'];

    openCombatEndCascade(g, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });

    const vues = bandes('expositionALaCorruption');
    expect(vues.length, 'l’exposition est GLOBALE (pire Degré affronté) : UNE entrée de règle').toBe(1);
    const bande = vues[0];
    expect(bande.participants!.map((r) => r.id)).toEqual([H[0].id, H[1].id]);
    expect(bande.groupOwner, 'plusieurs porteurs → possession de groupe').toBe(true);
    expect(bande.actorId, 'aucun porteur ne s’approprie la fenêtre').toBeUndefined();
    expect(modalOwnerOf(g())).toBe('*');
    expect(seatOwns(g(), 0, H[0].id), 'l’hôte tient SA rangée').toBe(true);
    expect(seatOwns(g(), 1, H[1].id), 'l’invité tient la sienne, dans la MÊME fenêtre').toBe(true);
    expect(seatOwns(g(), 0, H[1].id), 'et l’hôte ne roule pas pour lui').toBe(false);
  });
});

describe('#1117 L4 — RAFALE de seuils de Corruption (LDB 19 l.70) : une fenêtre, jamais un jet muet', () => {
  it('deux héros débordent leur seuil dans la MÊME bande → leurs deux Tests s’ouvrent ensemble, aucun roulé en silence', () => {
    const { H, E } = setupCoop({ heros: 2 });
    E[0].traits = [{ id: 'corruption', arg: 'mineure' }] as Combatant['traits'];
    const porteurs = H.map((h) => g().battle!.combatants.find((x) => x.id === h.id)!);
    // Au SEUIL pile : l'échec du Test d'Exposition (Mineure → +1 Point) le fait DÉBORDER (l.70).
    for (const c of porteurs) c.corruption = corruptionThreshold(c);

    openCombatEndCascade(g, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });
    expect(bandes('expositionALaCorruption').length).toBe(1);
    jouerBande(false); // les DEUX rangées échouent → +1 Point chacune → deux seuils dus

    expect(porteurs.map((c) => c.corruption)).toEqual(porteurs.map((c) => corruptionThreshold(c) + 1));
    expect(corruptionsDues(g()).map((c) => [c.heroId, c.kind]), 'les deux seuils tiennent en UNE fenêtre, un par rangée').toEqual(H.map((h) => [h.id, 'seuil']));
    expect(bandes('seuilDeCorruption').length).toBe(1);
    expect(g().party.find((h) => h.id === H[1].id)!.mutations ?? [], 'aucune mutation posée sans que son Test soit joué').toHaveLength(0);
    jouerBande(true); // la Corruption contenue
    expect(corruptionDue(g())).toBeNull();
  });

  // LDB 17 l.67
  it('les deux seuils ratés : chacun choisit de renier SA mutation, l’un après l’autre', () => {
    const { H, E } = setupCoop({ heros: 2 });
    E[0].traits = [{ id: 'corruption', arg: 'mineure' }] as Combatant['traits'];
    const porteurs = H.map((h) => g().battle!.combatants.find((x) => x.id === h.id)!);
    for (const c of porteurs) { c.corruption = corruptionThreshold(c); c.resilience = 2; }

    openCombatEndCascade(g, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });
    jouerBande(false);
    jouerBande(false);
    for (const h of H) {
      expect(reniementDu(g())?.heroId).toBe(h.id);
      trancherLeReniement(g, true); // −1 Résilience, aucune mutation
    }
    // Après le report (`battle.over`), la décision s'écrit sur `party` (#4860).
    const finaux = H.map((h) => g().party.find((x) => x.id === h.id)!);
    expect(H.map((h) => faitsDe(g().journal).filter((f) => f.genre === 'reserve' && f.champ === 'resilience' && f.cible === h.id).length), 'le Point perdu reste au journal de la partie').toEqual([1, 1]);
    expect(finaux.map((h) => [h.resilience, (h.mutations ?? []).length])).toEqual([[1, 0], [1, 0]]);
  });
});

describe('#4574 — la rangée d’Exposition prévoit le fait que son gain applique (LDB 19 l.35)', () => {
  it('jetée, la rangée prévoit le fait de `gainCorruption` ; validée, elle porte ce même fait, et sa ligne au journal', () => {
    const { H, E } = setupCoop({ heros: 1 });
    E[0].traits = [{ id: 'corruption', arg: 'mineure' }] as Combatant['traits'];
    const porteur = g().battle!.combatants.find((x) => x.id === H[0].id)!;
    porteur.corruption = 0;
    openCombatEndCascade(g, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });
    poserLaBande(false);
    const rangee = () => jetsEnVue(g()).flatMap((j) => j.lignes).find((l) => l.qui === H[0].id);
    const fait = { genre: 'corruption', cible: H[0].id, camp: 'groupe', valeur: 1, total: 1 } as const;
    expect(rangee()?.consequences, 'la rangée jetée prévoit le gain').toEqual([{ genre: 'corruption', valeur: 1, qui: H[0].id, ton: 'echec', detail: { total: 1 } }]);
    const bande = bandes('expositionALaCorruption')[0];
    g().jetValider('cascade');
    expect(bande.participants!.find((r) => r.id === H[0].id)!.faits, 'le fait appliqué est le fait prévu').toEqual([fait]);
    expect(porteur.corruption).toBe(1);
    expect([...g().battle!.log.map((e) => e.entree), ...g().journal]).toContainEqual(expect.objectContaining({ sorte: 'fait', fait, nom: nomDe(porteur) }));
  });
});

describe('#1281 — une rangée RÉSOLUE D’OFFICE laisse SA ligne de dé (zéro jet silencieux)', () => {
  /** CE QUE LE JOUEUR LIT : la bande de fin de combat se joue COMBAT OUVERT — ses lignes vont donc au
   *  journal de COMBAT (`combatLog.journaliser`), la seule surface ouverte alors ; `state.journal`
   *  reste lu pour le cas où le combat serait déjà refermé. */
  const entrees = () => [...(g().battle?.log ?? []).map((e) => e.entree), ...g().journal];
  const traces = () => entrees().flatMap((e) => (e.sorte === 'jet' ? [e] : []));

  it('cadence RAPIDE, fin de combat : chaque rangée auto-résolue porte SA ligne de dé au journal', () => {
    const { H, E } = setupCoop({ heros: 2 });
    E[0].traits = [{ id: 'corruption', arg: 'mineure' }] as Combatant['traits'];
    E[0].dead = true; // la créature affrontée est tombée : seuls les héros passent leur Test (LDB 19)
    setCadence('rapide'); // aucun jet ne se surface → la bande entière part en résolution d'office

    openCombatEndCascade(g, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });

    expect(g().pendingCascade, 'aucune fenêtre : tout est résolu d’office').toBeNull();
    const lignes = traces();
    expect(lignes.length, 'UNE ligne de dé par rangée auto-résolue').toBe(2);
    expect(lignes.map((l) => l.camp.nom).sort()).toEqual(H.map((h) => h.label).sort());
    for (const l of lignes) expect(l).toEqual(jetDe({ skill: 'resistance' }));
  });

  /**
   * L'Exposition en ÉCHEC laisse sa ligne de jet (dé et Degré), pas seulement
   * « +1 Point de Corruption ». CHEMIN RÉEL de bout en bout (`openCombatEndCascade`
   * en cadence rapide) : aucune rangée fabriquée à la main, aucun appel de socle en direct.
   *
   * L'échec est rendu CERTAIN par la donnée, pas par une valeur forcée : Endurance 1 et aucune
   * Compétence → cible au plancher, que seul un 01 franchirait (le test le vérifie).
   */
  it('Exposition en ÉCHEC : le Degré ET le dé PRÉCÈDENT la conséquence, au lieu de disparaître', () => {
    const { H, E } = setupCoop({ heros: 1 });
    E[0].traits = [{ id: 'corruption', arg: 'mineure' }] as Combatant['traits'];
    E[0].dead = true; // seule la rangée du héros reste (LDB 19 : le Test échoit aux survivants)
    const porteur = g().battle!.combatants.find((x) => x.id === H[0].id)!;
    porteur.characteristics.endurance = 1;
    porteur.skills = [];
    setCadence('rapide');
    banc.setState({ journal: [] } as never);

    openCombatEndCascade(g, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });

    const iDe = entrees().findIndex((e) => e.sorte === 'jet');
    const iGain = entrees().findIndex((e) => e.sorte === 'fait' && e.fait.genre === 'corruption' && e.fait.valeur > 0);
    expect(iDe, 'la ligne de dé EXISTE (elle disparaissait entièrement avant #1281)').toBeGreaterThanOrEqual(0);
    const de = entrees()[iDe]!;
    expect(de).toEqual(jetDe({ skill: 'resistance' }, { nom: H[0].label }));
    const { camp, reussi } = de as Extract<typeof de, { sorte: 'jet' }>;
    // C'est la CIBLE qui doit être au plancher, pas le dé observé : assérer le dé laisserait le test
    // VERT en mentant si la donnée remontait la cible (l'échec ne viendrait plus alors que du hasard).
    expect(camp.cible, 'cible au plancher : seul un 01 la franchirait — l’échec vient de la DONNÉE').toBeLessThanOrEqual(1);
    expect(camp.roll, 'et le dé tombé n’est pas ce 01').toBeGreaterThan(1);
    expect(reussi, 'le jet est bien un ÉCHEC').toBe(false);
    // Critère #2 du ticket : le DEGRÉ d'exposition est nommé sur l'échec, par la situation de la bande que la trace porte (#5790).
    expect('teste' in camp.sujet ? camp.sujet.precision?.libelle : undefined, 'le Degré affronté est NOMMÉ sur l’échec').toContain('Corruption (Mineure)');
    expect(iGain, 'la conséquence est là aussi').toBeGreaterThanOrEqual(0);
    expect(iDe, 'le dé et son Degré se lisent AVANT leur effet').toBeLessThan(iGain);
  });
});

describe('#1117 L4 — la pénalité d’ÉTATS pèse sur la rangée, des DEUX côtés de la scission', () => {
  /** La voie résolue d'office et la voie influençable du Test de Contraction sortent de la MÊME
   *  rangée, pénalité d'États comprise. Sonné : « -10 à tous les Tests » (`LDB 16 l.125`). */
  it('la rangée du Sonné porte le −10 NOMMÉ, et la moitié résolue d’office garde la MÊME cible', () => {
    const { H } = setupCoop({ heros: 2 });
    const porteurs = H.map((h) => g().battle!.combatants.find((x) => x.id === h.id)!);
    // E 30 : la cible de Très Facile (+60) reste SOUS le plafond de 99 (`clampTarget`) — le test
    // mesure la pénalité d'États, pas l'écrêtage.
    for (const c of porteurs) { c.tookCriticalThisFight = true; c.characteristics.endurance = 30; c.skills = []; }
    projeterLesEtats(porteurs[0], [{ id: 'sonne', value: 1 }] as Combatant['conditions']);

    openCombatEndCascade(g, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });
    const bande = g().pendingCascade!.participants.find((s) => s.kind === 'maladieDeFinDeCombat')!;
    const row = (id: string) => bande.participants!.find((r) => r.id === id)!;

    expect(row(H[0].id).target, 'cible = base + 60 (Très Facile) − 10 (Sonné)').toBe(row(H[0].id).base! + 50);
    expect(row(H[1].id).target, 'porteur sain : base + 60, aucun malus').toBe(row(H[1].id).base! + 60);
    expect((row(H[0].id).mods ?? []).some((m) => m.value === -10), 'le −10 est NOMMÉ, pas un écart muet').toBe(true);
    expect(row(H[1].id).mods ?? []).toEqual([]);

    // Moitié RÉSOLUE D'OFFICE (aucun porteur piloté) : les MÊMES rangées, donc la même cible.
    const { others } = splitBandRows(bande, () => false);
    expect(others!.participants!.find((r) => r.id === H[0].id)!.target).toBe(row(H[0].id).target);
  });
});
