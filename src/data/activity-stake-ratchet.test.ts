/**
 * Une Activité à JET dit son ENJEU (#1117 L3) : garde de la DONNÉE qui alimente les étapes de cascade.
 *
 * Le prédicat de jet est celui du moteur (`activityRolls`), pas un grep : une Activité LANCE si elle
 * porte un Test, à la racine de sa `resolution` ou dans son `flow`. Symétrie EXIGÉE dans les deux sens :
 *  - une Activité qui LANCE porte son enjeu ;
 *  - une Activité SANS Test n'en porte AUCUN (pas de zone d'enjeu muette au pied du volet).
 */
import { resolution } from '../engine/resolution.testkit';
import { texteDeLEnjeu } from './schemas/catalogue/enjeux';
import { EMPTY_FLOW } from '../engine/flowCore';
import { resolveStake } from './schemas/catalogue/enjeuDeCascade';
import { describe, it, expect } from 'vitest';
import { activityRolls } from '../engine/activities';
import { testsDActiviteDuFlow } from '../engine/testDActivite';
import { ACTIVITIES } from './index';
import { rangeesDesSites } from './schemas/catalogue/sites';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { activityStakeRef, regles, skills, symptoms, etats, talents, qualities, spells, characteristics, psychologies } from './index';

/** Les Activités dont une règle porte les Tests : l'issue qu'elle désigne, et la règle. ADE II 21 l.102-115 */
const ISSUES_DE_REGLE = new Map(regles.flatMap((r) => (r.creationDArtefact ? [[r.creationDArtefact.produitFini.id as string, r.id] as const] : [])));

describe('une Activité à JET dit son ENJEU (#1117 L3)', () => {
  const aJet = ACTIVITIES.filter((a) => activityRolls(a));

  it('le prédicat de jet classe le catalogue réel : Mendier lance et se joue, Récupérer ne lance pas', () => {
    expect(aJet.map((a) => a.id)).toContain('mendier'); // LDB 09 l.97
    expect(aJet.map((a) => a.id)).not.toContain('recuperer'); // EDOC 053 l.50
  });

  it('toute Activité qui lance porte son enjeu', () => {
    expect(aJet.filter((a) => !a.stake).map((a) => a.id), 'Activité à jet SANS enjeu — le joueur doit savoir ce que son Test met en jeu (`stake`, activities.json)').toEqual([]);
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
      const r = resolveStake(activityStakeRef(a.id), catalogueDuProcessus());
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
    // armure, dont la règle est au livre en VO seule (ADE3 24 l.26-30) ; les postes d'un convoi, tenus par qui s'engage (LDB 75 l.5) ; l'issue que désigne une règle ;
    // l'Activité de fourrage qui tient sa règle de l'option « Trouver de la nourriture et des herbes » (LDB 09 l.556-563).
    const fouilles = new Set(rangeesDesSites(catalogueDuProcessus()).flatMap(({ rangee }) => rangee.fouilles));
    const convois = ACTIVITIES.filter((a) => a.convoi).map((a) => `${a.id} → regle:mercenaires`);
    const augures = ACTIVITIES.filter((a) => a.id === 'augure' || (a.flow && testsDActiviteDuFlow(a.flow).includes('augure'))).map((a) => `${a.id} → regle:tableau-augure`);
    const fourrages = ACTIVITIES.filter((a) => a.fourrage && a.rule).map((a) => `${a.id} → regle:trouver-de-la-nourriture`);
    expect(ACTIVITIES.flatMap((a) => (a.rule ? [`${a.id} → ${a.rule.type}:${a.rule.id}`] : [])).sort())
      .toEqual([...augures, 'reparer-une-armure → regle:reparer-une-armure-en-activite', ...convois, ...fourrages, ...[...fouilles].map((id) => `${id} → regle:defenses-et-butin-des-cites-temples`), ...[...ISSUES_DE_REGLE].map(([id, regle]) => `${id} → regle:${regle}`)].sort());
  });

  it('FAIL-CLOSED : la porte refuse une Activité sans enjeu et un id inconnu', () => {
    expect(!!texteDeLEnjeu({ dataset: 'activite', kind: 'recuperer' }, catalogueDuProcessus())).toBe(false); // Activité SANS Test (EDOC 053 l.50)
    expect(!!texteDeLEnjeu({ dataset: 'activite', kind: 'revenus' }, catalogueDuProcessus())).toBe(true);
    expect(() => activityStakeRef('recuperer')).toThrow(/aucune entrée d'enjeu/);
    expect(() => activityStakeRef('id-qui-n-existe-pas')).toThrow(/aucune entrée d'enjeu/);
  });

  it('FAIL-CLOSED : le prédicat de jet voit les 4 formes, et ne voit pas une Activité sans Test', () => {
    expect(activityRolls({ resolution: resolution({ skill: { id: 'ragot' }, difficulty: 'intermediaire' }) })).toBe(true);
    expect(activityRolls({ resolution: resolution({ characteristic: 'intelligence', difficulty: 'intermediaire' }) })).toBe(true);
    expect(activityRolls({ resolution: resolution({ libre: [{ id: 'orientation' }], difficulty: 'intermediaire' }) })).toBe(true);
    expect(activityRolls({ flow: { kind: 'test', test: { aComposer: 'gain', difficulty: 'accessible' }, reussite: EMPTY_FLOW, echec: EMPTY_FLOW } })).toBe(true);
    // Un Flow sans Test ne lance pas : Raise Reputation (CRB 048 l.188).
    expect(activityRolls({ flow: { kind: 'effet', effet: { type: 'sEntrainer' } } })).toBe(false);
    // Le Rassemblement (ADE II 29 l.13) lance par le Test de sa `resolution` : Résistance.
    expect(activityRolls(ACTIVITIES.find((a) => a.id === 'rassemblement')!)).toBe(true);
    expect(activityRolls({})).toBe(false);
  });
});

it('le catalogue fournit des issues ordonnées, le lecteur texte conserve chacun de leurs effets (#4574)', () => {
  for (const a of ACTIVITIES) {
    if (!a.stake || a.stakeForm !== 'descripteur') continue;
    expect(Array.isArray(a.stake), a.id).toBe(true);
    if (typeof a.stake === 'string') continue;
    expect(resolveStake(activityStakeRef(a.id), catalogueDuProcessus()).text, a.id).toBe(
      a.stake.map(({ titre, effet }) => titre ? titre + ' : ' + effet : effet).join('\n'));
  }
});
