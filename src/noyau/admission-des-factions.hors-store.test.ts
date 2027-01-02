/**
 * MyEdO/game#5215 — ce qu'une faction admet dans une compagnie (`factions.json`, `especes`, `effectifMax`) : aucune porte
 * d'entrée ne laisse un membre qu'elle refuse (`refusDeLaBande`) : recrutement d'un brouillon, d'un pré-tiré ou d'une
 * fiche, transfert d'un réserviste, remplacement, groupe posé en bloc, ralliement d'une compagnie peuplée ; et la création
 * destinée à sa compagnie n'offre et ne tire que ses espèces, et que son sexe (`sexe`).
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { deuxCompagnies } from './compagnies.testkit';
import { avecLaPosition, compagnieParId, effectifDeLaCompagnie, factionDuMembre } from './compagnies';
import { refusDOuvrirLeFlow, runFlow } from './effets/effets';
import { engage } from './creation/engagement.testkit';
import { refusDEngagement } from './creation/engagement';
import { brouillonAuxJets } from './creation/remplir.testkit';
import { especesAdmises, especesOffertes, newDraft, rangeesDuTirageDEspece, withSpecies } from './creation/tiragesDuBrouillon';
import { sexesAdmis, withFaction, withSexe } from './creation/choixDuBrouillon';
import { rubriquesDeLaPage } from './creation/vueDeLaCreation';
import { ecrireActeur } from './monde/combatants';
import { bibliothequeAvecLeChapitre, CHAPITRE, GUILDE, LE_CHAPITRE } from '../engine/factionsDeTest.testkit';
import { admetLEspece, refusDeLaBande } from '../engine/factions';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import type { FlowDeScene } from '../data/schemas/defs-scenes/effets';
import type { HerosEngage, RemplacantEngage } from './creation/engagement';
import type { IdDeCompagnie } from './designations';

const BOURG = lieuDeTest('bourg');
const cat = bibliothequeAvecLeChapitre();
const brouillonNain = brouillonAuxJets(withSpecies(newDraft(4242, cat), 'nains'), 'presentation', cat);
const nain = (id: string): RemplacantEngage => ({ brouillon: { ...brouillonNain, label: id }, id });
const humain = (id: string): RemplacantEngage => engage(id, undefined, cat);
const ESPECE = { motif: 'especeRefusee', faction: { id: CHAPITRE }, espece: { id: 'humains-reiklander' } };
const COMPLET = { motif: 'effectifComplet', faction: { id: CHAPITRE }, max: 3 };

let banc: Banc;
let bande: IdDeCompagnie;
let candidats: IdDeCompagnie;
const g = () => banc.getState();
const raison = () => g().refus?.raison ?? null;
const noms = (c: IdDeCompagnie) => effectifDeLaCompagnie(g(), c).map((h) => h.id);
const rallier = (faction: typeof CHAPITRE): FlowDeScene => ({ kind: 'effet', effet: { type: 'ops', ops: [{ op: 'changerDeFaction', faction: { id: faction } }] } });

beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: cat, etat: { tailleDuGroupe: 2 } });
  banc.setState({ worldMap: { id: 'carte', label: 'Carte', routes: [], places: [{ id: BOURG, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'place' }, taille: 3 }] }, ...avecLaPosition(g(), { lieu: BOURG }) });
  ({ bande, candidats } = deuxCompagnies(g));
  runFlow(g, banc.setState, rallier(CHAPITRE));
});

describe('ce qu’une faction admet (MyEdO/game#5215)', () => {
  it('lit la race de l’espèce ; sans faction, sans `especes` ou sans espèce de création, tout entre', () => {
    expect([admetLEspece(CHAPITRE, 'nains-norse', cat), admetLEspece(CHAPITRE, 'halflings', cat), admetLEspece(GUILDE, 'halflings', cat), admetLEspece(undefined, 'halflings', cat), admetLEspece(CHAPITRE, 'skaven', cat), admetLEspece(CHAPITRE, undefined, cat)])
      .toEqual([true, false, true, true, true, true]);
  });

  it('l’effectif se compte en vivants ; l’espèce, sur tous', () => {
    const nains = Array.from({ length: 3 }, () => ({ species: 'nains' }));
    expect(refusDeLaBande(CHAPITRE, [...nains, { species: 'nains', dead: true }], cat)).toBeNull();
    expect(refusDeLaBande(CHAPITRE, [...nains, { species: 'nains' }], cat)).toEqual(COMPLET);
    expect(refusDeLaBande(CHAPITRE, [{ species: 'humains-reiklander', dead: true }], cat)).toEqual(ESPECE);
  });
});

describe('aucune porte ne fait entrer un membre que la faction refuse', () => {
  it('`recruterLeHeros` : un brouillon, au groupe puis à la réserve, jusqu’à l’effectif maximal, un mort libérant sa place', () => {
    expect([g().recruterLeHeros(humain('h')), raison(), noms(bande)]).toEqual([false, ESPECE, []]);
    for (const id of ['a', 'b', 'c']) g().recruterLeHeros(nain(id), bande);
    expect(noms(bande)).toEqual(['a', 'b', 'c']);
    expect([g().recruterLeHeros(nain('d')), raison()]).toEqual([false, COMPLET]);
    banc.setState((s) => ecrireActeur(s, 'c', (h) => ({ ...h, dead: true })));
    expect(g().recruterLeHeros(nain('d'), bande)).toBe(true);
  });

  it('`recruterLeHeros` : un pré-tiré à son espèce, une fiche de créature sans espèce de création', () => {
    const [refuse] = collectionDuCatalogue('pregens', cat).filter((p) => !admetLEspece(CHAPITRE, p.species.id, cat));
    expect(g().recruterLeHeros({ pretire: refuse!.id } as HerosEngage)).toBe(false);
    expect(raison()).toEqual({ ...ESPECE, espece: { id: refuse!.species.id } });
    expect(g().recruterLeHeros({ fiche: { ref: 'gobelin' } } as HerosEngage)).toBe(true);
  });

  it('`changerDeCompagnie` : le réserviste d’une autre compagnie', () => {
    g().recruterLeHeros(humain('h'), candidats);
    g().recruterLeHeros(nain('n'), candidats);
    g().changerDeCompagnie('h', bande);
    expect([raison(), noms(bande)]).toEqual([ESPECE, []]);
    g().changerDeCompagnie('n', bande);
    expect(noms(bande)).toEqual(['n']);
  });

  it('`remplacerLeHeros` : le remplaçant, jugé sans le sortant', () => {
    for (const id of ['a', 'b', 'c']) g().recruterLeHeros(nain(id), bande);
    expect([g().remplacerLeHeros('a', humain('h')), raison(), noms(bande)]).toEqual([false, ESPECE, ['a', 'b', 'c']]);
    expect([g().remplacerLeHeros('a', nain('d')), noms(bande)]).toEqual([true, ['d', 'b', 'c']]);
  });

  it('`fixerLeGroupe` : le groupe posé en bloc, avec la réserve de sa compagnie', () => {
    g().recruterLeHeros(humain('h'), candidats);
    const [h] = effectifDeLaCompagnie(g(), candidats);
    g().fixerLeGroupe([h!]);
    expect([raison(), noms(bande)]).toEqual([ESPECE, []]);
  });

  it('`changerDeFaction` : une compagnie peuplée ne se rallie qu’à une faction qui admet ses membres', () => {
    runFlow(g, banc.setState, rallier(GUILDE));
    g().recruterLeHeros(humain('h'));
    expect(refusDOuvrirLeFlow(g(), rallier(CHAPITRE))).toEqual(ESPECE);
    runFlow(g, banc.setState, rallier(CHAPITRE));
    expect(compagnieParId(g(), bande)?.faction).toBe(GUILDE);
  });

  it('l’engagement d’une création (`refusDEngagement`)', () => {
    expect(refusDEngagement(g(), (humain('h') as { brouillon: typeof brouillonNain }).brouillon, {})).toEqual(ESPECE);
    expect(refusDEngagement(g(), brouillonNain, {})).toBeNull();
  });
});

describe('la création destinée à une compagnie n’offre que les espèces de sa faction', () => {
  it('le brouillon ouvert porte la faction de la compagnie d’entrée ; sa page et son tirage s’y tiennent, hors d’elle tout est offert', () => {
    g().ouvrirLaCreation({ compagnie: bande, options: {} });
    const d = g().creation!.brouillon;
    expect(d.faction).toBe(CHAPITRE);
    const offertes = especesAdmises(d, cat);
    expect(new Set(offertes.map((e) => e.refChar.id))).toEqual(new Set(['nain']));
    const page = rubriquesDeLaPage(d, 'species', undefined, cat);
    const famille = page.find((r) => r.genre === 'choix' && r.id === 'famille') as { options: unknown[] };
    expect(famille.options).toHaveLength(1);
    const rangees = rangeesDuTirageDEspece(d, cat);
    expect(rangees.flatMap((r) => r.ids).every((id) => admetLEspece(CHAPITRE, id, cat))).toBe(true);
    expect(rangees).toHaveLength(1);
    expect(rangees[0]!.min).toBe(1);
    const tirage = page.find((r) => r.id === 'tirage') as { donnees: { de: { sides: number } } };
    expect(tirage.donnees.de.sides, 'une seule issue au tirage').toBe(1);
    g().fenetreFermer('creation');
    g().ouvrirLaCreation({ compagnie: candidats, options: {} }, d);
    expect(g().creation!.brouillon.faction).toBeUndefined();
    expect(especesAdmises(g().creation!.brouillon, cat)).toEqual(especesOffertes(d, cat));
  });

  it('un candidat naît membre de la faction qui l’engage, sa compagnie n’en ayant aucune ; dans une autre, il en devient membre', () => {
    const candidat = { brouillon: withFaction({ ...brouillonNain, label: 'k' }, GUILDE, cat), id: 'k' };
    const faction = () => factionDuMembre(g(), effectifDeLaCompagnie(g(), candidats).find((h) => h.id === 'k')!);
    expect([g().recruterLeHeros(candidat, candidats), faction()]).toEqual([true, GUILDE]);
    banc.setState((s) => ({ compagnies: s.compagnies.map((c) => (c.id === candidats ? { ...c, faction: CHAPITRE } : c)) }));
    expect(faction()).toBe(CHAPITRE);
  });

  it('la création n’offre que le sexe de la faction, et le pose', () => {
    const cloitre = catalogueAvec({ 'factions.json': [{ ...LE_CHAPITRE, races: [...LE_CHAPITRE.races], sex: 'F' }] });
    const libre = newDraft(1, cloitre), entrante = withFaction(libre, CHAPITRE, cloitre);
    expect([libre.apparence.sex, entrante.apparence.sex]).toEqual(['M', 'F']);
    expect([sexesAdmis(libre, cloitre), sexesAdmis(entrante, cloitre)]).toEqual([['M', 'F'], ['F']]);
    expect(withSexe(entrante, 'M', cloitre)).toBe(entrante);
    expect(withFaction(entrante, undefined, cloitre).faction).toBeUndefined();
  });

  it('l’espèce se tire, au dé, parmi celles de la faction', () => {
    const leve = banc.getState().leverLeBrouillon(g().tirerUnBrouillon().brouillon, 'career');
    expect('refus' in leve ? leve : admetLEspece(CHAPITRE, leve.speciesId, cat) && leve.speciesId !== '').toBe(true);
  });
});
