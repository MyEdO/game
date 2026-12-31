/**
 * L'Activité confiée (MyEdO/game#7489) : `confierUneActivite` fait jeter à un exécutant payé le Test d'une Activité
 * d'interlude, dont les conséquences et le revers vont à l'employeur, sans dépense d'Activité, une fois sa Conscience
 * professionnelle tirée. HOW 02 l.17 ; HOW 09 l.7-11 ; LDB 23 l.5, l.197-209 ; AA 74 l.186-206
 */
import { describe, expect, it } from 'vitest';
import { texteRedige } from '../hote/journal.testkit';
import {
  catalogueDuBanc,
  catalogueDuJeu5e,
  ouvrirLeBanc,
  type Banc,
  mettreLeMJ,
} from './banc.testkit';
import { avanceEtapeCascade, draineCascade, poseSansEffet, poseSurDeNonTombe } from './cascade.testkit';
import { lesDesA } from './battleRng.testkit';
import type { CascadeStep } from './pendings/cascade';
import { BOURSE, PRIX, auMercenaire, bourse, differe, drapeau, jouer, journal, participant, tirerSansEffet } from './interlude.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { validateScene } from './validateScene';
import { emptyScene } from './monde/scene';
import { flowFromEffects } from './monde/flow';
import { EFFECT_HANDLERS } from './effets/effets';
import { pnjSansCase } from './monde/spawn';
import { sourceDeLaGraine } from './rollSeam';
import { desFixes, setDesFixes } from '../engine/fixedDie';
import { testValue } from '../engine/skills';
import { modificateurDeDifficulte } from '../engine/types';
import { entreeDeRefus } from '../engine/journal';
import { garanti } from '../lib/garanti';
import { EMPTY_FLOW } from '../engine/flowCore';
import { texteAuJournal } from '../hote/journal';
import { dataLabel } from '../data/schemas/dataLabel';
import { ACTIVITIES } from '../data';
import { activityById } from '../engine/activities';
import type { ConfierUneActivite, FlowDeScene } from '../data/schemas/defs-scenes/effets';

const CAT = catalogueDuBanc();
const VOLEUR: ConfierUneActivite['executant'] = { profil: { id: 'humain' }, carriere: { id: 'voleur' }, niveau: 1 };
const ESPION: ConfierUneActivite['executant'] = { ...VOLEUR, carriere: { id: 'espion' } };
const MALADRESSE: FlowDeScene = { kind: 'si', condition: { kind: 'maladresse' }, alors: drapeau('trahi') };
const IMPRESSIONNANT: FlowDeScene = { kind: 'si', condition: { kind: 'slThreshold', op: '<=', value: -4 }, alors: drapeau('trahi') };

/** La personne que l'exécutant observe. */
const CIBLE: ConfierUneActivite['target'] = { personne: { scene: { id: 'taverne' }, entite: { id: 'mercenaire' } } };
const confiee = (activite = 'observer-une-cible', executant = VOLEUR, revers?: FlowDeScene): ConfierUneActivite =>
  ({ type: 'confierUneActivite', activite: { id: activite }, ...(activityById(activite)?.designe ? { target: CIBLE } : {}), executant, ...(revers ? { revers } : {}) });
const effet = (e: ConfierUneActivite): FlowDeScene => ({ kind: 'effet', effet: e });

/** L'employeur « b » engage le mercenaire pour `e`, le MJ à la table, puis l'interlude s'ouvre. */
function engager(e: ConfierUneActivite, coeur: '4e' | '5e' = '4e', apres?: FlowDeScene): Banc {
  const banc = auMercenaire(differe(apres ? { kind: 'sequence', etapes: [effet(e), apres] } : effet(e)), coeur);
  mettreLeMJ(banc);
  banc.getState().jouerAction('mercenaire', 'engager');
  banc.actions.ouvrirLInterlude(3);
  return banc;
}
/** L'étape de genre `kind` des séquences du banc. */
const etapeDe = (banc: Banc, kind: CascadeStep['kind']): CascadeStep | undefined =>
  [banc.getState().pendingCascade, ...banc.getState().suspendedCascades].flatMap((c) => c?.participants ?? []).find((e) => e.kind === kind);
/** Joue l'étape de l'effet différé, puis la Conscience professionnelle de l'exécutant au d100 `conscience` : qu'aucun siège
 *  ne tient, il jette `roll` et sa conséquence suit. */
function tirer(banc: Banc, conscience: number, roll: number): void {
  avanceEtapeCascade(banc.getState);
  lesDesA(1, roll, () => avanceEtapeCascade(banc.getState, () => conscience));
}
/** `tirer` un exécutant honnête ; rend son étape. */
function jeter(banc: Banc, roll: number): CascadeStep {
  tirer(banc, 1, roll);
  const etape = garanti(etapeDe(banc, 'activiteConfiee'), roll, 'étape de l’exécutant');
  expect(etape.result?.roll, 'témoin : le d100 posé').toBe(roll);
  return etape;
}
const jetons = (banc: Banc) => banc.getState().party.map((h) => (h.activeEffects ?? []).filter((e) => e.reverseToken).length);

describe('le Test de l’exécutant', () => {
  it.each([['4e', 'observer-une-cible', VOLEUR], ['5e', 'observer-une-cible-5e', { ...VOLEUR, carriere: { id: 'voleur-5e' } }]] as const)(
    'cœur %s : la réussite va à l’employeur, qui garde toutes ses Activités, et l’interlude arrive à ses Activités', (coeur, activite, executant) => {
      const banc = engager(confiee(activite, executant), coeur);
      expect(bourse(banc, 'b')).toBe(BOURSE - PRIX);
      jeter(banc, 2);
      tirerSansEffet(banc.getState);
      expect(jetons(banc)).toEqual([0, 1]);
      const { interlude, pendingCascade, pendingOrders } = banc.getState();
      expect([interlude?.phase, pendingCascade, pendingOrders]).toEqual(['activities', null, []]);
      expect(participant(banc, 'b').left).toBe(participant(banc, 'a').left);
    });

  it('se juge sur sa fiche : la Classe de sa carrière fait la Difficulté, sa Compétence la cible', () => {
    const jets = [VOLEUR, ESPION].map((executant) => ({ executant, etape: jeter(engager(confiee('observer-une-cible', executant)), 50) }));
    expect(jets.map(({ etape }) => etape.difficulty)).toEqual(['intermediaire', 'complexe']);
    for (const { executant: { profil, carriere, niveau }, etape } of jets) {
      const fiche = pnjSansCase({ ref: profil.id, parcours: { carrieres: { [carriere.id]: niveau } } }, 'temoin', 'Témoin', sourceDeLaGraine, CAT);
      expect(etape.target).toBe(testValue(fiche, { skill: { id: 'perception' } }, undefined, CAT) + modificateurDeDifficulte(etape.difficulty!, '4e'));
      expect(etape.label).toContain(carriere.id === 'voleur' ? 'Voleur' : 'Espion');
      expect(etape.stake).toBeDefined();
    }
  });

  it('ses dés de fiche tombent à la porte avant son jet (#7589)', () => {
    const banc = auMercenaire(differe(effet(confiee())));
    banc.getState().jouerAction('mercenaire', 'engager');
    const avant = desFixes();
    setDesFixes(true);
    try {
      banc.actions.ouvrirLInterlude(3);
      const vues: (string | undefined)[] = [];
      const enTete = () => banc.getState().pendingCascade?.participants[banc.getState().pendingCascade!.cursor];
      while (enTete()?.kind !== 'activiteConfiee' && vues.length < 80) { vues.push(enTete()?.kind); avanceEtapeCascade(banc.getState); }
      expect([vues.filter((k) => k === 'naissance'), enTete()?.kind]).toEqual([['naissance'], 'activiteConfiee']);
      banc.getState().jetImposerLeResultat('cascade', 2, enTete()!.id);
      expect(enTete()?.result).toMatchObject({ roll: 2, success: true });
      banc.getState().jetValider('cascade');
    } finally { setDesFixes(avant); }
    tirerSansEffet(banc.getState);
    expect(jetons(banc)).toEqual([0, 1]);
  });

  it('une sauvegarde relue entre le jet et la fin de sa conséquence la finit une seule fois, puis la suite du Flow', () => {
    const revers: FlowDeScene = { kind: 'choix', invite: 'Payer son silence', options: [{ id: 'oui', label: 'Oui', flow: MALADRESSE }, { id: 'non', label: 'Non', flow: EMPTY_FLOW }] };
    const banc = engager(confiee('observer-une-cible', VOLEUR, revers), '4e', drapeau('apres'));
    jeter(banc, 99);
    expect(banc.getState().flags).not.toHaveProperty('apres');
    const relu = ouvrirLeBanc({ desFixes: false });
    chargerSurLeBanc(relu, sauverLeBanc(banc));
    const etapes = draineCascade(relu.getState, 200, poseSansEffet, (e) => (e.kind === 'choixDeFlux' ? 'oui' : undefined));
    expect(etapes.filter((k) => k === 'activiteConfiee' || k === 'choixDeFlux')).toEqual(['choixDeFlux']);
    expect(relu.getState().flags).toMatchObject({ trahi: true, apres: true });
    expect([relu.getState().interlude?.phase, relu.getState().pendingOrders]).toEqual(['activities', []]);
  });
});

describe('sous le cœur 5e, l’exécutant nommé par une carrière du LDB', () => {
  it('jette sur la fiche de sa jumelle du CRB', () => {
    const etape = jeter(engager(confiee('observer-une-cible-5e', VOLEUR), '5e'), 50);
    const cat = catalogueDuJeu5e();
    const cible = (carriere: string) => testValue(pnjSansCase({ ref: 'humain', parcours: { carrieres: { [carriere]: 1 } } }, 'temoin', 'Témoin', sourceDeLaGraine, cat), { skill: { id: 'perception' } }, undefined, cat);
    expect(cible('voleur-5e'), 'témoin : les deux fiches diffèrent').not.toBe(cible('voleur'));
    expect(etape.target).toBe(cible('voleur-5e') + modificateurDeDifficulte(etape.difficulty!, '5e'));
  });
});

describe('le Test secret confié (LDB 23 l.116)', () => {
  it('se tire sans fenêtre, une ligne « jet caché » au journal ; l’employeur connaît l’expert, réussi ou raté', () => {
    const issues = [1, 99].map((roll) => {
      const banc = engager(confiee('consulter-un-expert-5e'), '5e');
      const genres: (string | undefined)[] = [];
      while (banc.getState().pendingCascade && genres.length < 40) {
        genres.push(banc.getState().pendingCascade!.participants.find((e) => e.kind === 'activiteConfiee')?.kind);
        lesDesA(1, roll, () => avanceEtapeCascade(banc.getState, (e) => (e.kind === 'operationsDuMondeDe' ? poseSurDeNonTombe(1)(e) : poseSansEffet(e))));
      }
      expect(genres.filter(Boolean), 'aucune étape de Test').toEqual([]);
      const employeur = banc.getState().party.find((h) => h.id === 'b')!;
      return { expert: employeur.expertConnu, trompe: !!employeur.activeEffects?.some((e) => e.relanceTrompeuse), caches: banc.getState().journal.map((e) => texteRedige(e)).filter((x) => x.includes('jet caché')) };
    });
    expect(issues.map((i) => i.trompe)).toEqual([false, true]);
    expect(issues[0].caches).toHaveLength(1);
    expect([issues[1].caches, issues[1].expert]).toEqual([issues[0].caches, { ...issues[0].expert, trompeur: true }]);
    expect(issues[0].expert?.carriere.id).toBe('herboriste');
  });
});

describe('la Conscience professionnelle de l’exécutant (AA 74 l.186-206)', () => {
  const cible = (banc: Banc) => etapeDe(banc, 'activiteConfiee')?.target;
  const honnete = () => { const banc = engager(confiee()); tirer(banc, 1, 50); return cible(banc)!; };

  it('escroc : l’Activité ne se fait pas, la suite du Flow vient, le prix est perdu', () => {
    const banc = engager(confiee(), '4e', drapeau('apres'));
    tirer(banc, 56, 2);
    tirerSansEffet(banc.getState);
    expect(cible(banc)).toBeUndefined();
    expect(banc.getState().journal.map((e) => texteAuJournal(e, banc.getState()))).toContain('Voleur a disparu avec l’argent reçu. (dé fixé)');
    expect([jetons(banc), bourse(banc, 'b'), banc.getState().flags.apres]).toEqual([[0, 0], BOURSE - PRIX, true]);
    expect([banc.getState().interlude?.phase, banc.getState().pendingOrders]).toEqual(['activities', []]);
  });

  it.each([90, 100])('au d100 %i, l’employeur n’est pas là pour le tenir : son Test à −20', (conscience) => {
    const banc = engager(confiee());
    tirer(banc, conscience, 50);
    expect(cible(banc)).toBe(honnete() - 20);
  });

  it.each([[1, 0], [100, -20]] as const)('tire-au-flanc : l’ordre de l’employeur, jeté à %i, change sa cible de %i', (ordre, ecart) => {
    const banc = engager(confiee(), '4e', drapeau('apres'));
    tirer(banc, 73, 50);
    const etape = garanti(etapeDe(banc, 'ordreALExecutant'), 'ordre', 'Test de Commandement');
    expect(etape).toMatchObject({ actorId: 'b', difficulty: 'difficile' });
    lesDesA(1, ordre, () => { while (!cible(banc)) avanceEtapeCascade(banc.getState); });
    expect(cible(banc)).toBe(honnete() + ecart);
    tirerSansEffet(banc.getState);
    expect(banc.getState().flags.apres).toBe(true);
  });

  it('sans MJ, le dé tombe en silence et le Test vient aussitôt ; le journal du joueur tait le caractère', () => {
    const sansMJ = (d100: number) => {
      const banc = auMercenaire(differe(effet(confiee())), '4e');
      banc.getState().jouerAction('mercenaire', 'engager');
      banc.actions.ouvrirLInterlude(3);
      lesDesA(1, d100, () => avanceEtapeCascade(banc.getState));
      return banc;
    };
    const banc = sansMJ(90);
    expect([etapeDe(banc, 'conscienceDeLExecutant'), !!etapeDe(banc, 'activiteConfiee')]).toEqual([undefined, true]);
    expect(cible(banc)).toBe(honnete() - 20);
    const tiree = banc.getState().journal.find((e) => e.auMJ)!;
    expect(texteAuJournal(tiree, banc.getState())).toBeNull();
    mettreLeMJ(banc);
    expect(texteAuJournal(tiree, banc.getState())).toContain('Distrait');
  });

  /** L'aide payée au d100 `conscience`, l'ordre de l'employeur jeté à `ordre` : l'a-t-il eue, et la suite du Flow. */
  const aide = (conscience: number, ordre = 1) => {
    const banc = auMercenaire(differe({ kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'seFaireAider', carriere: VOLEUR.carriere, aide: drapeau('aide') } }, drapeau('apres')] }), '4e');
    mettreLeMJ(banc);
    banc.getState().jouerAction('mercenaire', 'engager');
    banc.actions.ouvrirLInterlude(3);
    tirer(banc, conscience, ordre);
    lesDesA(1, ordre, () => tirerSansEffet(banc.getState));
    const { flags } = banc.getState();
    return [flags.aide, flags.apres];
  };
  it('l’aide payée : perdue avec l’escroc, ou l’ordre raté au tire-au-flanc ; l’employeur présent tient les autres au travail', () => {
    expect([aide(1), aide(56), aide(73, 1), aide(73, 100), aide(96)]).toEqual([[true, true], [undefined, true], [true, true], [undefined, true], [true, true]]);
  });
});

describe('le revers', () => {
  it.each([
    ['Maladresse', MALADRESSE, 99, true],
    ['Maladresse', MALADRESSE, 98, undefined],
    ['Maladresse', MALADRESSE, 11, undefined],
    ['Échec Impressionnant', IMPRESSIONNANT, 98, true],
    ['Échec Impressionnant', IMPRESSIONNANT, 60, undefined],
  ] as const)('sur %s, cas %#', (_nom, revers, roll, attendu) => {
    const banc = engager(confiee('observer-une-cible', VOLEUR, revers));
    jeter(banc, roll);
    expect(banc.getState().flags.trahi).toBe(attendu);
  });

  it('se joue après la branche du verdict, sous l’employeur', () => {
    const banc = engager(confiee('dernieres-nouvelles', { ...VOLEUR, carriere: { id: 'messager' } }, { kind: 'effet', effet: { type: 'journal', desc: 'Le revers.' } }));
    jeter(banc, 2);
    const lu = journal(banc);
    expect(lu.indexOf('Tu apprends une rumeur')).toBeGreaterThan(-1);
    expect(lu.indexOf('Le revers.')).toBeGreaterThan(lu.indexOf('Tu apprends une rumeur'));
  });
});

describe('les refus à la prise', () => {
  const refus = (banc: Banc, e: ConfierUneActivite, porteurId?: string) => EFFECT_HANDLERS.confierUneActivite.refusDOuverture(e, banc.getState(), porteurId);

  it('hors d’un interlude, l’Effet se refuse et le journal le dit', () => {
    const banc = auMercenaire(differe(effet(confiee())));
    expect(refus(banc, confiee(), 'a')).toEqual({ motif: 'horsDInterlude' });
    jouer(banc, effet(confiee()), 'a');
    expect([banc.getState().pendingCascade, ...banc.getState().journal.slice(-1)]).toMatchObject([null, entreeDeRefus({ motif: 'horsDInterlude' })]);
  });

  it.each([
    ['Activité de l’autre édition', confiee('observer-une-cible-5e'), 'observer-une-cible-5e'],
    ['Activité hors de l’interlude', confiee('plein-air'), 'plein-air'],
    ['Activité bloquée', confiee('alchimie-ordinaire'), 'alchimie-ordinaire'],
    ['Activité qui ne se confie pas', confiee('reputation'), 'reputation'],
  ] as const)('%s : l’offre se refuse sans prendre le prix', (_nom, e, id) => {
    const banc = auMercenaire(differe(effet(e)));
    const attendu = { motif: 'activiteFermee', activite: dataLabel(ACTIVITIES.find((a) => a.id === id)!.label) } as const;
    banc.getState().jouerAction('mercenaire', 'engager');
    expect([bourse(banc, 'b'), banc.getState().pendingOrders]).toEqual([BOURSE, []]);
    expect(banc.getState().refus?.raison).toEqual(attendu);
    banc.actions.ouvrirLInterlude(3);
    tirerSansEffet(banc.getState);
    expect(refus(banc, e, 'a')).toEqual(attendu);
  });

  it('sans employeur, ou sous un exécutant sans la Compétence avancée du Test', () => {
    const banc = auMercenaire(differe(effet(confiee())));
    banc.actions.ouvrirLInterlude(3);
    tirerSansEffet(banc.getState);
    expect(refus(banc, confiee(), 'absent')).toEqual({ motif: 'aucuneCible' });
    expect(refus(banc, confiee('fanmaris'), 'a')).toMatchObject({ motif: 'nonTentable', quoi: { skill: { id: 'projectiles', spec: 'arc' } } });
    expect(refus(banc, confiee('vol-a-la-tire'), 'a')).toMatchObject({ motif: 'accesReserve' });
    expect(refus(banc, confiee(), 'a')).toBeNull();
  });

  it('de deux Activités confiées par une offre, une seule ouverte suffit', () => {
    const banc = auMercenaire(differe({ kind: 'sequence', etapes: [effet(confiee('observer-une-cible-5e')), effet(confiee())] }));
    banc.getState().jouerAction('mercenaire', 'engager');
    expect(bourse(banc, 'b')).toBe(BOURSE - PRIX);
  });
});

describe('la validation de scène', () => {
  const erreurs = (e: ConfierUneActivite): string[] => {
    const scene = emptyScene('taverne', 5, 5, CAT);
    scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 2, y: 2 } });
    scene.triggers.push({ id: 'offre', rect: { x: 0, y: 0, w: 1, h: 1 }, flow: flowFromEffects([{ type: 'delayedEffect', auProchainInterlude: true, flow: effet(e) }]) });
    return validateScene([scene], undefined, undefined, CAT).filter((w) => w.level === 'error').map((w) => w.message);
  };
  const JET: FlowDeScene = { kind: 'test', test: { characteristic: 'force', difficulty: 'intermediaire' }, reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'sequence', etapes: [] } };

  it.each([
    ['sans Flow', confiee('reputation'), /n’a pas de Flow/],
    ['à son propre prix', confiee('reprendre-l-ancien-repaire'), /son propre prix/],
    ['à deux Tests', confiee('mendier'), /n’est pas un Test simple/],
    ['à deux Tests qui se suivent', confiee('consulter-un-expert'), /n’est pas un Test simple/],
    ['à Trait psychologique choisi', confiee('convalescence'), /demande un choix/],
    ['à établissement choisi', confiee('rejoindre-un-gang'), /demande un choix/],
    ['qui développe l’établissement du preneur', confiee('agrandir-son-gang'), /demande un choix/],
    ['au revers qui porte un Test', confiee('observer-une-cible', VOLEUR, { kind: 'si', condition: { kind: 'maladresse' }, alors: JET }), /revers.*Test/],
    ['à Test secret, au revers qui en lirait l’issue', confiee('consulter-un-expert-5e', VOLEUR, MALADRESSE), /revers.*Test secret/],
  ])('Activité %s : faute', (_nom, e, faute) => {
    expect(erreurs(e)).toContainEqual(expect.stringMatching(faute));
  });

  it('une Activité à Test simple, au revers sans Test, passe', () => {
    expect([confiee('observer-une-cible', VOLEUR, MALADRESSE), confiee('dernieres-nouvelles', VOLEUR, IMPRESSIONNANT), confiee('observer-une-cible-5e'), confiee('consulter-un-expert-5e')].flatMap(erreurs)).toEqual([]);
  });
});
