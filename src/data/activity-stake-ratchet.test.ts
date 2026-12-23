/**
 * CLIQUET NOMINATIF « une Activité à JET dit son ENJEU » (#1117 L3) — troisième pendant des cliquets
 * du chantier, à l'étage de l'ACTIVITÉ : les deux autres tiennent les étapes de cascade et les
 * coquilles de modale, celui-ci la DONNÉE qui les alimente.
 *
 * Le prédicat de jet est celui du moteur (`activityRolls`), pas un grep : une Activité LANCE si elle
 * déclare des `tests`/`freeSkill`, ou si son résolveur dérive la compétence du héros
 * (Revenus, Artisanat, Apprentissage, Réputation). Symétrie EXIGÉE dans les deux sens :
 *  - une Activité qui LANCE et qui est JOUABLE porte son enjeu (stock restant nominatif, décroissant) ;
 *  - une Activité SANS Test n'en porte AUCUN (pas de zone d'enjeu muette au pied du volet).
 */
import { describe, it, expect } from 'vitest';
import { activityRolls } from '../engine/activities';
import { ACTIVITIES, rangeesDesSites } from './index';
import {
  resolveStake, activityStakeRef, hasActivityStake,
  regles, skills, symptoms, etats, talents, qualities, spells, characteristics, psychologies,
} from './index';

/** Activités à JET encore SANS enjeu — chacune motivée. Retirer un id d'ici est le geste de solde. */
const SANS_ENJEU: Record<string, string> = {};

/** Activités à JET dont la dette `blocked` retire l'entrée de tous les catalogues jouables : leur
 *  issue n'est pas écrite, donc rien de mécanique à mettre en jeu. Elles reviennent avec leur
 *  résolveur — l'enjeu naîtra avec lui. */
const BLOQUEES_SANS_ISSUE = [
  'accomplir-un-rituel',
];

/** Les Activités dont une règle porte les Tests : l'issue qu'elle désigne, et la règle. ADE II 04 l.102-115 */
const ISSUES_DE_REGLE = new Map(regles.flatMap((r) => (r.creationDArtefact ? [[r.creationDArtefact.produitFini.id as string, r.id] as const] : [])));

describe('cliquet — une Activité à JET dit son ENJEU (#1117 L3)', () => {
  const aJet = ACTIVITIES.filter((a) => activityRolls(a));
  const jouables = aJet.filter((a) => !a.blocked);

  it('le prédicat de jet classe le catalogue réel : Mendier lance et se joue, Récupérer ne lance pas', () => {
    expect(jouables.map((a) => a.id)).toContain('mendier'); // LDB 09 l.97
    expect(aJet.map((a) => a.id)).not.toContain('recuperer'); // EDOC 8 l.176
  });

  it('toute Activité JOUABLE qui lance porte son enjeu (stock restant EXACTEMENT celui énuméré)', () => {
    const sans: string[] = jouables.filter((a) => !a.stake).map((a) => a.id).sort();
    const neufs = sans.filter((id) => !(id in SANS_ENJEU));
    expect(neufs, 'Activité à jet SANS enjeu — le joueur doit savoir ce que son Test met en jeu (`stake`, activities.json)').toEqual([]);
    const perimes = Object.keys(SANS_ENJEU).filter((id) => !sans.includes(id));
    expect(perimes, 'stock PÉRIMÉ : ces Activités ont désormais leur enjeu — retirer leur ligne').toEqual([]);
  });

  it('les Activités à jet SANS enjeu bloquées sont EXACTEMENT celles énumérées', () => {
    const bloquees = aJet.filter((a) => a.blocked && !a.stake).map((a) => a.id).sort();
    expect(bloquees).toEqual([...BLOQUEES_SANS_ISSUE].sort());
  });

  it('aucune Activité SANS Test ne porte d’enjeu (pas de zone muette au pied du volet)', () => {
    const muettes = ACTIVITIES.filter((a) => !activityRolls(a) && !ISSUES_DE_REGLE.has(a.id) && a.stake).map((a) => a.id);
    expect(muettes, 'une Activité sans Test n’a rien à mettre en jeu').toEqual([]);
  });

  it('chaque enjeu RÉSOUT par la porte unique, et rend une porte de lecture vivante', () => {
    const FOYERS: Record<string, { id: string }[]> = {
      regles, skills, symptoms, etats, talents, qualities, spells, characteristics, psychologies,
      activities: ACTIVITIES,
    };
    const morts: string[] = [];
    for (const a of ACTIVITIES.filter((x) => x.stake)) {
      const r = resolveStake(activityStakeRef(a.id));
      expect(r.text, `${a.id} : enjeu vide`).not.toBe('');
      const rule = r.rule!;
      if (!(FOYERS[rule.category] ?? []).some((x) => x.id === rule.id)) morts.push(`${a.id} → ${rule.category}:${rule.id}`);
    }
    expect(morts, 'renvoi vers un foyer inexistant').toEqual([]);
  });

  it('le FOYER par défaut est l’Activité elle-même, et il PORTE la règle (desc verbatim)', () => {
    // Amendement A (#1117) : pas de fiche `regles.json` doublon — mais un foyer sans règle serait
    // une porte qui n'ouvre sur rien : une Activité dont l'enjeu ne nomme pas d'autre foyer doit
    // porter sa `desc` verbatim.
    const creuses = ACTIVITIES.filter((a) => a.stake && !a.rule && !a.desc).map((a) => a.id);
    expect(creuses, 'enjeu renvoyant à une fiche d’Activité SANS desc verbatim — le ⓘ n’ouvrirait sur aucune règle').toEqual([]);
    // Les foyers DÉPORTÉS mesurés : l'Augure, dont la règle jouée est la table des Symboles ; chaque fouille d'une rangée
    // de site, dont la règle jouée est la table des défenses et du butin (Lustria 84 l.40-51) ; la réparation d'une
    // armure, dont la règle est au livre en VO seule (ADE3 24 l.26-30) ; l'issue que désigne une règle ;
    // l'Activité de fourrage qui tient sa règle de l'option « Trouver de la nourriture et des herbes » (LDB 09 l.558-565).
    const fouilles = new Set(rangeesDesSites.flatMap((r) => r.fouilles));
    const fourrages = ACTIVITIES.filter((a) => a.fourrage && a.rule).map((a) => `${a.id} → regle:trouver-de-la-nourriture`);
    expect(ACTIVITIES.flatMap((a) => (a.rule ? [`${a.id} → ${a.rule.type}:${a.rule.id}`] : [])).sort())
      .toEqual(['augure → regle:tableau-augure', 'reparer-une-armure → regle:reparer-une-armure-en-activite', ...fourrages, ...[...fouilles].map((id) => `${id} → regle:defenses-et-butin-des-cites-temples`), ...[...ISSUES_DE_REGLE].map(([id, regle]) => `${id} → regle:${regle}`)].sort());
  });

  it('FAIL-CLOSED : la porte refuse une Activité sans enjeu et un id inconnu', () => {
    expect(hasActivityStake('recuperer')).toBe(false); // Activité SANS Test (EDOC 8 l.176)
    expect(hasActivityStake('revenus')).toBe(true);
    expect(() => activityStakeRef('recuperer')).toThrow(/aucune entrée d'enjeu/);
    expect(() => activityStakeRef('id-qui-n-existe-pas')).toThrow(/aucune entrée d'enjeu/);
  });

  it('FAIL-CLOSED : le prédicat de jet voit les 5 formes, et ne voit pas une Activité sans Test', () => {
    expect(activityRolls({ tests: [{ skill: { id: 'ragot' } }] })).toBe(true);
    expect(activityRolls({ tests: [{ characteristic: 'intelligence' }] })).toBe(true);
    expect(activityRolls({ freeSkill: [{ id: 'orientation' }] })).toBe(true);
    expect(activityRolls({ resolver: 'income', difficulty: 'accessible' })).toBe(true); // compétence dérivée du héros
    expect(activityRolls({ resolver: 'craftExtended' })).toBe(true); // Difficulté portée par l'ouvrage
    // Une compétence dérivée sans Difficulté déclarée ne lance pas : Raise Reputation (CRB 048 l.188).
    expect(activityRolls({ resolver: 'reputation' })).toBe(false);
    // Un résolveur QUELCONQUE ne suffit pas : seuls ceux qui DÉRIVENT la compétence comptent
    // (`identify` lance par ses `tests` authorés, pas par son résolveur).
    expect(activityRolls({ resolver: 'identify' })).toBe(false);
    // Le Rassemblement (ADE II 8 l.122) lance par ses `tests` en donnée : Résistance.
    expect(activityRolls(ACTIVITIES.find((a) => a.id === 'rassemblement')!)).toBe(true);
    expect(activityRolls({})).toBe(false);
    expect(activityRolls({ tests: [] })).toBe(false);
  });
});

it('le catalogue fournit des issues ordonnées, le lecteur texte conserve chacun de leurs effets (#4574)', () => {
  for (const a of ACTIVITIES) {
    if (!a.stake || a.stakeForm !== 'descripteur') continue;
    expect(Array.isArray(a.stake), a.id).toBe(true);
    if (typeof a.stake === 'string') continue;
    expect(resolveStake(activityStakeRef(a.id)).text, a.id).toBe(
      a.stake.map(({ titre, effet }) => titre ? titre + ' : ' + effet : effet).join('\n'));
  }
});
