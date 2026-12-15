/** Les postes du comptoir et la relève après une perte. MyEdO/game#6497, #6507. */
import { projeterLesEtats } from '../../../../src/engine/conditions';
import { describe, expect, it } from 'vitest';
import { jouerLeJeu, jouerLeResultat } from '../../../../src/hote/jouerLeJeu';
import { entreesDuJeu, ouvrirAuGroupe } from '../../../../src/hote/partie';
import { carriereSousLEdition, lancementDuProjet, parserSousCatalogue, placeServiceSchema } from '../../../../src/noyau';
import { colons, recrues } from './colons';
import { carteDeLustrie, COLONIE, RELAIS_DU_COMPTOIR, scenesDeLustrie } from './cote';
import { cycle } from './cycle';
import { JEU } from './lustrie';

function auComptoir(etat: 'complet' | 'vacant' | 'mort' | 'sans-relais' | 'deroute' | 'inconscients') {
  const o = { ...ouvrirAuGroupe(entreesDuJeu(7, JEU.composition.regles), JEU, () => {}), lignes: 0, jour: null };
  const { catalogue, forgerUnId } = o.partie.etat();
  const groupe = colons(o.partie, forgerUnId, catalogue, 7);
  const worldMap = carteDeLustrie(catalogue);
  const lieu = worldMap.places.find((l) => l.id === COLONIE)!;
  if (etat !== 'sans-relais' && etat !== 'deroute') {
    const lu = parserSousCatalogue(placeServiceSchema, { id: 'relais', kind: { id: RELAIS_DU_COMPTOIR }, niveau: 1 }, catalogue);
    if (!lu.success) throw lu.error;
    const { when: _when, refus: _refus, ...relais } = lu.data;
    lieu.services!.push(relais);
  }
  if (etat === 'inconscients') for (const h of groupe) projeterLesEtats(h, [{ id: 'inconscient', value: 1 }]);
  if (etat === 'deroute') for (const h of groupe) h.dead = true;
  if (etat === 'mort') groupe[1].dead = true;
  if (etat === 'vacant' || etat === 'sans-relais') groupe.splice(1, 1);
  const scenes = scenesDeLustrie(worldMap, catalogue);
  const lancement = lancementDuProjet({ worldMap, scenes }, groupe, lieu.scene.id, null);
  const r = jouerLeResultat(o, o.partie.lancer(lancement), null);
  expect(r.resultats.filter((x) => x.refus)).toEqual([]);
  return o;
}

describe('les colons en Lustrie', () => {
  it('un départ 5e couvre les quatre rôles sans recrue supplémentaire et ravitaille chaque héros', () => {
    const o = auComptoir('complet');
    try {
      const groupe = o.partie.etat().party;
      expect(groupe.map((h) => h.career)).toEqual(['garde', 'chasseur-de-primes', 'herboriste', 'voleur'].map((id) => carriereSousLEdition(id, o.partie.etat().catalogue)));
      expect(new Set(groupe.map((h) => h.id)).size).toBe(4);
      for (const h of groupe) expect(h.items!.filter((i) => i.trappingId === 'ration').length).toBeGreaterThanOrEqual(4);
      expect(groupe[1].items!.map((i) => i.trappingId)).toEqual(expect.arrayContaining(['arbalete', 'carreau']));
      expect(recrues(o)).toEqual([]);
    } finally { o.partie.fermer(); }
  });

  it('sans relais, les quatre postes disent pourquoi le recrutement est fermé', () => {
    const o = auComptoir('sans-relais');
    try {
      const offres = recrues(o);
      expect(offres).toHaveLength(4);
      for (const offre of offres) expect(offre.refus).toContain('relais');
    } finally { o.partie.fermer(); }
  });

  it('après la mort de toute la compagnie, un seul poste de secours se pourvoit sans relais', () => {
    const o = auComptoir('deroute');
    try {
      const offre = recrues(o).find((c) => c.id === 'recruter/front')!;
      expect(offre.refus).toBeNull();
      expect(jouerLeJeu(o, offre.jouer(), null).resultats.filter((x) => x.refus)).toEqual([]);
      expect(o.partie.etat().party.filter((h) => !h.dead)).toHaveLength(1);
      expect(recrues(o).filter((c) => !c.refus)).toEqual([]);
    } finally { o.partie.fermer(); }
  });

  it('si les survivants sont tous inconscients, le comptoir ouvre une semaine de repos', () => {
    const o = auComptoir('inconscients');
    try {
      const c = cycle(o);
      expect(c.issue).toBeNull();
      expect(c.commandes.filter((a) => a.destination)).toEqual([]);
      const repos = c.commandes.find((a) => a.id === 'convalescence')!.jouer();
      if (!('issue' in repos)) throw Error('Interlude attendu');
      expect(jouerLeResultat(o, repos, null).resultats.filter((x) => x.refus)).toEqual([]);
      expect(o.partie.etat().interlude?.weeks).toBe(1);
    } finally { o.partie.fermer(); }
  });

  it.each(['vacant', 'mort'] as const)('le relais pourvoit un poste %s sans remplacer de vivant', (etat) => {
    const o = auComptoir(etat);
    try {
      const avant = o.partie.etat();
      const vivants = avant.party.filter((h) => !h.dead).map((h) => h.id);
      const offre = recrues(o).find((c) => c.id === 'recruter/tireur')!;
      expect(offre.refus).toBeNull();
      expect(o.partie.etat().prochainId).toBe(avant.prochainId);
      expect(jouerLeJeu(o, offre.jouer(), null).resultats.filter((x) => x.refus)).toEqual([]);
      const apres = o.partie.etat().party;
      expect(apres.filter((h) => !h.dead)).toHaveLength(4);
      expect(apres.map((h) => h.id)).toEqual(expect.arrayContaining(vivants));
      const nouveau = apres.find((h) => !avant.party.some((x) => x.id === h.id))!;
      expect(['chasseur', 'chasseur-de-primes'].map((id) => carriereSousLEdition(id, o.partie.etat().catalogue))).toContain(nouveau.career);
      expect(recrues(o)).toEqual([]);
    } finally { o.partie.fermer(); }
  });
});
