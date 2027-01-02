/**
 * LA FICHE EN SCÈNE (MyEdO/game#7875, `src/hote/ficheEnScene.ts`) : la bande rangée autour de son chef, et l'arme ouverte par ce
 * qu'en dit le livre et le calcul de son Test.
 */
import { dataLabel } from '../data/schemas/dataLabel';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { opsAuxFaces } from '../engine/opsAuxDes.testkit';
import type { Combatant } from '../engine/types';
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from '../noyau/banc.testkit';
import { engage } from '../noyau/creation/engagement.testkit';
import { lancerLeScenario } from '../noyau/lancementDeScenario';
import { ecrireActeur } from '../noyau/monde/combatants';
import { REGLAGE } from '../noyau/tourDeCampagne.testkit';
import { emptyNarratif, ficheDuPorteur, ficheEditee, porteurEnVue } from '../noyau/index';
import type { EtatDeJeu } from '../noyau/etat';
import { lancementDuScenario } from '../scenes/test-scenarios/_shared';
import { testScenarios } from '../scenes/test-scenarios/index';
import { t } from '../i18n';
import { bandeEnScene, groupeEnScene } from './enScene';
import { zonesDeLaFiche } from './fiche';
import { termeDuCodex } from './ficheDePnj';
import type { Entite } from './elements';
import { enCommun, ficheEnScene, ficheSansPartie } from './ficheEnScene';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);
import { COND } from '../engine/etatsNommes';

const RANGS = { ...REGLAGE, lieutenants: { max: 5, niveau: 2 } } as EtatDeJeu['reglageDuTour'];

/** Un groupe de `a`, qui l'a fondé, à `h` ; `d` et `g` sont d'une créature du bestiaire. */
function groupe(reglageDuTour: EtatDeJeu['reglageDuTour']): Banc {
  const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: 10, reglageDuTour, successionDuPatron: { characteristic: 'sociabilite' } } });
  for (const id of 'abcdefgh') banc.getState().recruterLeHeros(engage(id));
  banc.setState((s) => ecrireActeur(s, ['b', 'c'], (h) => ({ ...h, careerLevel: 2 })));
  for (const id of ['b', 'c']) banc.getState().designerLeLieutenant(id);
  banc.setState((s) => ecrireActeur(s, ['d', 'g'], (h) => ({ ...h, creatureId: 'rat-geant' })));
  return banc;
}

describe('la bande autour de celui qu’on lit', () => {
  it('le chef, ses lieutenants, puis chaque troupe d’un tenant, une troupe par profil', () => {
    const bande = bandeEnScene(groupe(RANGS).getState());
    expect(bande.map((m) => [m.id, m.rang])).toEqual([['a', 'chef'], ['b', 'lieutenant'], ['c', 'lieutenant'], ...['d', 'g', 'e', 'f', 'h'].map((id) => [id, undefined])]);
    const troupes = bande.map((m) => m.troupe);
    expect([troupes.slice(0, 3), new Set(troupes.slice(3, 5)), new Set(troupes.slice(5)).size]).toEqual([[null, null, null], new Set(['rat-geant']), 1]);
  });

  it('sans rangs, le groupe dans son ordre, sans troupe', () => {
    expect(bandeEnScene(groupe(REGLAGE).getState()).map((m) => [m.id, m.troupe])).toEqual([...'abcdefgh'].map((id) => [id, null]));
  });
});

it('la fiche d’un héros dit ses séquelles, hors des seules marques, et ses maladies (MyEdO/game#7967)', () => {
  const banc = groupe(REGLAGE);
  const perte = { uid: 's1', label: 'Œil perdu', location: 'tete' }, marque = { uid: 's2', label: 'Cicatrice', location: 'tete', cosmetic: true };
  banc.setState((s) => ecrireActeur(s, ['a'], (h) => ({ ...h, traumas: [perte, marque], diseases: [{ id: 'purulence-de-test', phase: 'active', symptoms: [] }, { id: 'galopante', phase: 'incubation', symptoms: [] }] }) as never));
  const [porteur] = zonesDeLaFiche(banc.getState(), { porteur: 'a' })['fiche.porteur'];
  expect(porteur.elements.map((e) => e.id).filter((id) => /^(sequelle|maladie)\//.test(id))).toEqual(['sequelle/s1', 'maladie/purulence-de-test']);
});

it('la fiche nomme une Marque arcanique et rend son texte ; celle qui offre un geste ne s’y dit qu’une fois (VDM 10 l.239)', () => {
  const banc = groupe(REGLAGE);
  const { forgerUnId: idNeuf, catalogue } = banc.getState();
  const marque = (h: Combatant): Combatant => {
    const c = structuredClone(h);
    for (const [table, face] of [['vdm-marques-arcaniques-mort', 2], ['vdm-marques-arcaniques-mort', 8], ['vdm-marques-arcaniques-lumiere', 1]] as const) opsAuxFaces(c, [{ op: 'rollTable', table: { id: table }, memoriser: 'marque' }], { idNeuf, auteurId: null, now: 0, catalogue }, () => face);
    return c;
  };
  banc.setState((s) => ecrireActeur(s, ['a'], marque));
  const [porteur] = zonesDeLaFiche(banc.getState(), { porteur: 'a' })['fiche.porteur'];
  const puces = porteur.elements.filter((e) => /^(marque|effet)\//.test(e.id));
  expect(puces.map((e) => [e.id.split('/')[0], 'libelle' in e && e.libelle])).toEqual([['marque', 'Cataractes'], ['marque', findEffectTableById('vdm-marques-arcaniques-lumiere', catalogueDuProcessus()).entries[0].label], ['effet', 'J\'entends des gens qui sont morts']]);
  const texte = JSON.stringify(zonesDeLaFiche(banc.getState(), { porteur: 'a', objet: puces[0].id }));
  expect(texte).toContain('Un voile blanc couvre vos yeux');
});

it('les PA qu’un sort réserve au corps à corps se lisent à la fiche et à la bande (LDB 48 l.134 ; #6157)', () => {
  const banc = groupe(REGLAGE);
  banc.setState((s) => ecrireActeur(s, ['a'], (h) => ({ ...h, activeEffects: [{ id: 'bouclier', label: 'Bouclier céruléen', bonus: 0, duration: { kind: 'rounds', left: 3 }, apAll: 4, apContre: { type: 'melee' } } as never] })));
  const lus = JSON.stringify([zonesDeLaFiche(banc.getState(), { porteur: 'a' }), enCommun(banc.getState(), ['a'])]);
  expect(lus.match(/\d+ \(\d+ contre le corps à corps\)/g)?.length).toBeGreaterThan(1);
});

/** Les faits de la chose `e` qui composent son Test : ceux qui le suivent, jusqu'à ses Dégâts. */
const faitsDe = (e: Entite) => e.page!.elements.flatMap((x) => (x.type === 'puce' && x.id.startsWith('fait/') ? [x] : []));
const partsDuTest = (e: Entite): [string, number][] => { const f = faitsDe(e); const [test, fin] = [t('ecran.statbloc.test'), t('codex.fiche.degats')].map((nom) => f.findIndex((p) => p.libelle === nom)); return f.slice(test + 1, fin < 0 ? undefined : fin).map((p) => [p.libelle, Number(p.valeur!.replace('−', '-'))]); };
const somme = (e: Entite) => [faitsDe(e).find((p) => p.libelle === t('ecran.statbloc.test'))?.valeur, partsDuTest(e).reduce((n, [, v]) => n + v, 0)];

it('le score d’une Compétence s’explique en entier : ce qui le change se nomme et se chiffre', () => {
  const banc = groupe(RANGS);
  banc.setState((s) => ecrireActeur(s, ['d'], (h) => ({ ...h, skills: [{ id: 'calme', characteristic: 'force-mentale', advances: 10 }], conditions: [{ id: COND.extenue, value: 1 }] })));
  const [calme] = ficheDuPorteur(banc.getState(), 'd')!.competences;
  const [volet] = zonesDeLaFiche(banc.getState(), { porteur: 'd', objet: 'competence/calme' })['fiche.objet'];
  expect([somme(volet), partsDuTest(volet).length]).toEqual([[String(calme.valeur), calme.valeur], 3]);
});

describe('l’arme ouverte à la fiche en scène', () => {
  /** Chaque arme du groupe d'un scénario, Exténué, et la fiche en scène ouverte à elle. */
  function armesDuGroupe() {
    const scenario = testScenarios.find((s) => s.id === 'a-bord-de-la-caraque')!;
    const banc = ouvrirLeBanc({ graine: 7 });
    lancerLeScenario(banc.getState, banc.setState, lancementDuScenario(scenario, banc.getState().forgerUnId, catalogueDuBanc()));
    banc.setState((s) => ecrireActeur(s, s.party.map((h) => h.id), (h) => ({ ...h, conditions: [{ id: COND.extenue, value: 1 }] })));
    const etat = banc.getState();
    return etat.party.filter((h) => porteurEnVue(etat, h.id)).flatMap((h) => ficheDuPorteur(etat, h.id)!.armes.map((arme, i) => ({ arme, vue: ficheEnScene(etat, { porteur: h.id, objet: `arme/${i}` })!, bien: arme.uid ? ficheEnScene(etat, { porteur: h.id, objet: arme.uid }) : null })));
  }

  it('les parts de son Test font son score, chacune nommée', () => {
    const armes = armesDuGroupe();
    expect(armes.length).toBeGreaterThan(0);
    for (const { arme, vue } of armes) {
      expect(somme(vue.arme!), arme.libelle).toEqual([String(arme.valeur), arme.valeur]);
      expect(partsDuTest(vue.arme!).some(([, n]) => n < 0)).toBe(true);
    }
  });

  it('une bête qui mord sans la Compétence du Groupe de sa Morsure : ses Augmentations se nomment aussi', () => {
    const banc = groupe(RANGS);
    banc.setState((s) => ecrireActeur(s, ['d'], (h) => ({ ...h, skills: [{ id: 'corps-a-corps', spec: 'bagarre', characteristic: 'capacite-de-combat', advances: 10 }], weapons: [{ ...h.weapons[0], subType: undefined }] })));
    const [arme] = ficheDuPorteur(banc.getState(), 'd')!.armes;
    expect([arme.teste, partsDuTest(ficheEnScene(banc.getState(), { porteur: 'd', objet: 'arme/0' })!.arme!)[1]]).toEqual([{ skill: { id: 'corps-a-corps' } }, ['Corps à corps', 10]]);
  });

  it('ses Atouts et ses Défauts, au texte du livre, sous leur nom ; ses gestes, ceux de l’objet qu’elle est', () => {
    const armes = armesDuGroupe();
    const dites = armes.filter(({ arme }) => arme.qualites.length);
    expect(dites.length).toBeGreaterThan(0);
    for (const { arme, vue } of dites) expect(vue.textes.flatMap((x) => x.nom ?? [])).toEqual(arme.qualites.map((q) => q.libelle));
    const portees = armes.filter(({ arme }) => arme.uid);
    expect(portees.length).toBeGreaterThan(0);
    for (const { vue, bien } of portees) expect(bien!.textes, 'la même chose lue parmi les Possessions').toEqual(vue.textes);
    for (const { vue } of portees) expect(vue.arme!.elements.some((e) => e.id === 'porter' || e.id === 'main')).toBe(true);
  });
});

describe('ce qu’une troupe a en commun', () => {
  it('à un seul, tout ce qu’il montre ; à plusieurs, ce qu’ils ont tous, à la même valeur', () => {
    const banc = groupe(RANGS);
    const [un, autre] = ['e', 'f'].map((id) => enCommun(banc.getState(), [id]));
    const calme = dataLabel(entreeDe('skills', 'calme', catalogueDuProcessus())!.label);
    expect([un, un.scores.some((x) => x.nom === calme)]).toEqual([autre, true]);
    banc.setState((s) => ecrireActeur(s, ['f'], (h) => ({ ...h, characteristics: { ...h.characteristics, 'force-mentale': h.characteristics['force-mentale'] + 1 } })));
    const deux = enCommun(banc.getState(), ['e', 'f']);
    expect(deux).toEqual({ ...un, scores: un.scores.filter((x) => x.nom !== calme) });
  });

  it('le groupe compte ceux qui peuvent se battre, et chacun dit le geste qui le renvoie', () => {
    const banc = groupe(RANGS);
    expect(groupeEnScene(banc.getState()).prets).toBe(8);
    banc.setState((s) => ecrireActeur(s, ['h'], (h) => ({ ...h, conditions: [{ id: COND.inconscient, value: 1 }] })));
    const { prets, membres } = groupeEnScene(banc.getState());
    expect([prets, membres.length, membres[0].renvoi]).toEqual([7, 8, { jeu: { type: 'renvoyerLeHeros', args: ['a'] }, refus: null }]);
  });

  it('le dernier membre du groupe ne se renvoie pas (MyEdO/game#7967)', () => {
    const banc = groupe(RANGS);
    banc.setState((s) => ecrireActeur(s, [...'bcdefgh'], (h) => ({ ...h, dead: true })));
    expect(groupeEnScene(banc.getState()).membres.map((m) => m.renvoi.refus)).toEqual([t('ecran.groupe.renvoyer.dernier')]);
  });
});

describe('un personnage qu’aucune partie ne porte', () => {
  const cat = catalogueDuBanc();
  const fiche = (id: string, objet?: string) => ficheSansPartie(ficheEditee({ id: 'x', kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id } }, emptyNarratif(), cat)!, cat, objet);

  it('une arme que seul son Trait donne s’ouvre au texte de ce Trait', () => {
    const { scene } = fiche('villageois', 'arme/1');
    expect([scene.arme!.nom, scene.textes.length > 0]).toEqual(['Mains nues', true]);
    const { scene: sansObjet } = fiche('elementaire-de-mer', 'arme/0');
    expect(sansObjet.textes).toEqual([{ nom: null, texte: termeDuCodex({ categorie: 'traits', id: 'arme' }, cat)!.texte }]);
  });

  it('ses réserves de Points toutes vides se taisent ; les Traits de ses armes et de son armure se rangent à part', () => {
    const { zones, scene } = fiche('troll-hcvm');
    expect(zones['fiche.porteur'][0].elements.filter((x) => x.id.startsWith('reserve/'))).toEqual([]);
    expect([scene.dits.armes.length, scene.dits.armure.length]).toEqual([2, 1]);
  });
});
