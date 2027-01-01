/**
 * #5513 — le PNJ de scène membre d'une faction (`SceneEntity.faction`) : sa fiche porte la faction (`Combatant.faction`,
 * posée par `fiche()`) et les Groupes qu'elle accorde (`groupesDe`) ; sa fiche gardée la garde à travers une sauvegarde.
 * Faction de fixture posée par le seam du catalogue (`factionsDeTest.testkit.ts`), scène construite.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { garderLesFichesDesPnj } from '../combatPlacement';
import { chargerSurLeBanc, sauverLeBanc } from '../persistance/save.testkit';
import { type Scene } from './scene';
import { ficheDuPnjDeScene } from './sceneNpc';
import { groupesDe } from '../../engine/groups';
import { bibliothequeAvecLaConfrerie, CONFRERIE, GROUPE_DE_LA_CONFRERIE } from '../../engine/factionsDeTest.testkit';
import { emptyScene } from './sceneNeuve';

/** Une scène où se tiennent le frère de la confrérie et un passant sans faction. */
function cloitre(): Scene {
  const s = emptyScene('cloitre', 6, 6);
  s.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  s.entities.push({ id: 'frere', kind: 'personnage', pos: { x: 2, y: 2 }, faction: { id: CONFRERIE }, statblock: { type: 'statblock', label: 'Frère', char: { 'force-mentale': 30 } } });
  s.entities.push({ id: 'passant', kind: 'personnage', pos: { x: 3, y: 3 }, statblock: { type: 'statblock', label: 'Passant', char: { 'force-mentale': 30 } } });
  return s;
}

let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: bibliothequeAvecLaConfrerie() });
  banc.getState().chargerLeProjet({ scenes: [cloitre()], entryId: 'cloitre', projet: null });
});

describe('#5513 — le PNJ de scène membre d’une faction', () => {
  it('sa fiche porte sa faction et le Groupe qu’elle accorde ; le passant, ni l’une ni l’autre', () => {
    const frere = ficheDuPnjDeScene(banc.getState(), 'frere', null)!;
    expect(frere.faction).toBe(CONFRERIE);
    expect(groupesDe(frere)).toContain(GROUPE_DE_LA_CONFRERIE);
    const passant = ficheDuPnjDeScene(banc.getState(), 'passant', null)!;
    expect(passant.faction).toBeUndefined();
    expect(groupesDe(passant)).not.toContain(GROUPE_DE_LA_CONFRERIE);
  });

  it('sa fiche gardée garde sa faction à travers une sauvegarde et son chargement', () => {
    garderLesFichesDesPnj(banc.getState, banc.setState, [ficheDuPnjDeScene(banc.getState(), 'frere', null)!]);
    const texte = sauverLeBanc(banc);
    banc.setState({ fichesDesPnj: [] });
    chargerSurLeBanc(banc, texte);
    expect(banc.getState().fichesDesPnj.map((g) => [g.fiche.id, g.fiche.faction])).toEqual([['frere', CONFRERIE]]);
  });
});
