/**
 * Le carnet à l'hôte texte (`lire {"quoi":"carnet"}`, `rendreLeCarnet`, MyEdO/game#7231) : un objectif de la partie,
 * son échéance au jour, son montant et son état, et l'Ambition d'un héros du groupe, ses étapes franchies ou à faire,
 * nommés par le noyau (`carnetEnVue`). Aucun scénario de test ne porte d'Ambition : l'état se pose au banc du noyau, le
 * narratif DÉCLARÉ, objectif et Ambition posés par leurs Effets ; la lecture passe par l'hôte sur un scénario sans objectif.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc } from '../../src/noyau/banc.testkit';
import { engage } from '../../src/noyau/creation/engagement.testkit';
import { resetSceneRegistry } from '../../src/noyau/monde/registreDesScenes';
import { emptyNarratif } from '../../src/noyau/monde/campaignNarratif';
import { applyEffects, relireLesConditionsDEtat } from '../../src/noyau/effets/effets';
import { designeLePorteur } from '../../src/noyau/effets/objectifs';
import { dayIndex } from '../../src/engine/clock';
import { formatMoney, fromBrass } from '../../src/engine/money';
import { rendreLeCarnet } from './vue';
import { fermerLaTable, table } from './hote.testkit';
import type { Ambition } from '../../src/data/schemas/defs-scenes/narratif';
import { emptyScene } from '../../src/noyau/monde/sceneNeuve';

afterEach(fermerLaTable);

const JOURS = 3;
const MONTANT = 30;
/** L'Ambition `vengeance` : l'étape `premier` tenue d'emblée (une bourse d'au moins 0 sou de cuivre), `second` au drapeau. */
const VENGEANCE: Ambition = {
  id: 'vengeance', titre: 'Venger les siens.', desc: 'Le récit.', sorte: { id: 'ambition-longue' },
  etapes: [
    { id: 'premier', desc: 'Réunir la prime.', when: { kind: 'money', atLeast: { brass: 0 } } },
    { id: 'second', desc: 'Abattre le dernier.', when: { kind: 'flag', expr: 'second' } },
  ],
};

describe('le carnet à l’hôte texte', () => {
  it('rend l’objectif de la partie et l’Ambition d’un héros du groupe, ses étapes franchies ou à faire', () => {
    resetSceneRegistry();
    const banc = ouvrirLeBanc();
    const g = banc.getState;
    const scene = emptyScene('scene-carnet', 6, 6);
    scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
    g().chargerLeProjet({ scenes: [scene], entryId: 'scene-carnet', narratif: { ...emptyNarratif(), ambitions: [VENGEANCE] }, projet: null });
    g().recruterLeHeros(engage('a1'));
    const jour = dayIndex(g().gameTime) + JOURS;
    applyEffects(g, banc.setState, [
      { type: 'setObjective', id: 'livraison', titre: 'Livrer', desc: 'Livrer', afterDays: JOURS, montantAuSolde: { brass: MONTANT } },
      { type: 'poserAmbition', ambitionId: 'vengeance', heroId: 'a1' },
    ]);
    relireLesConditionsDEtat(g, banc.setState);
    const lignes = rendreLeCarnet(g());
    expect(lignes).toContain(`objectif Livrer (livraison) · échéance jour ${jour} · ${formatMoney(fromBrass(MONTANT))} · en-cours`);
    expect(lignes).toContain(`ambition Venger les siens. (vengeance) · ${designeLePorteur(g(), { heros: 'a1' }).nom}`);
    expect(lignes.filter((l) => l.startsWith('  étape '))).toEqual([
      '  étape Réunir la prime. (premier) · franchie',
      '  étape Abattre le dernier. (second) · à faire',
    ]);
  });

  it('rend l’intrigue d’un objectif : sa cible, ses leviers connus, ses modificateurs, sa réponse attendue et ses actes', () => {
    resetSceneRegistry();
    const banc = ouvrirLeBanc();
    const scene = emptyScene('scene-carnet', 6, 6);
    scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
    banc.getState().chargerLeProjet({ scenes: [scene], entryId: 'scene-carnet', narratif: { ...emptyNarratif(), presetsPnj: [{ id: 'dame', base: { id: 'humain' }, profil: { label: 'Dame Elviel' } }] }, projet: null });
    applyEffects(banc.getState, banc.setState, [{ type: 'setObjective', id: 'pacte', titre: 'Pacte', desc: 'Pacte', intrigue: { methode: { id: 'intrigue' }, target: { presetId: 'dame' }, complexite: { id: 'mineure' }, leviers: [{ id: 'cherche-un-ami' }, { id: 'avide' }] } }]);
    expect(rendreLeCarnet(banc.getState()).slice(1)).toEqual([
      '  intrigue · cible Dame Elviel · complexité Mineure', '  acte Persuader (persuader)', '  acte Observer la cible (observer)', '  acte Se renseigner sur la cible (se-renseigner)',
      '  acte Sonder la cible (sonder) · Aucune réponse n’est à sonder.',
    ]);
    banc.setState((s) => ({ objectives: s.objectives.map((o) => ({ ...o, intrigue: { ...o.intrigue!, connus: { 'cherche-un-ami': { precision: 'degre', contrecoup: 5 } }, modificateurs: [{ dr: -1, label: 'Soupçon' }] } })) }));
    expect(rendreLeCarnet(banc.getState())).toEqual(expect.arrayContaining(['  levier La cible cherche un ami · Charme · +2 DR · contrecoup 5 %', '  modificateur Soupçon · −1 DR']));
  });

  it('`lire {"quoi":"carnet"}` lit le carnet de la partie', () => {
    const t = table();
    expect(t.nouvelle('echeance').erreur).toBeNull();
    const r = t.lire('carnet');
    expect(r.erreur).toBeNull();
    expect(r.lignes).toEqual(['carnet vide']);
  });
});
