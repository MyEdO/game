/**
 * Un Test que son porteur ne peut pas tenter est un ÉCHEC, et l'applier en applique la conséquence d'échec
 * sans jet : il lit l'issue (`success`, `sl`), jamais le dé (LDB 09 l.30 ; #2588 Q1). Les étapes naissent
 * des monteurs de production (`rollStep`, `monoStep`, `bandStep`) ou de leur producteur réel.
 */
import { EXTENUE, resolution } from '../engine/resolution.testkit';
import { testDeclare } from '../engine/resolutionDActivite';
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { buildStageSteps } from './travelPostes';
import { seaActivityRefus } from './seaActivities';
import { applierDe, startCascade } from './cascade';
import { spyApplier, TESTE_DE_TEST } from './cascade.testkit';
import { ECHEC_SANS_JET } from '../engine/tests';
import { activityById, applyTravelActivityResult, travelActivitySpec } from '../engine/activities';
import { activiteMer, avecActivite } from '../engine/activiteMer.testkit';
import { refusNePeutTenter } from '../engine/skills';
import { datasetFile, datasetSerializeRoot, setDataset } from '../data/overrides';
import { validateDataset } from '../data/schemas/validate';
import { garanti } from '../lib/garanti';
import { entreeDeRefus } from '../engine/journal';
import { hasCondition } from '../engine/conditions';
import { MINUTES_PER_DAY } from '../engine/clock';
import { type CombatStakeId, combatStakeRef, symptoms } from '../data';
import { t } from '../i18n';
import { bandStep, monoStep, rollStep } from './rollSeam';
import type { PortProfile } from '../engine/seaVoyage';
import type { Combatant } from '../engine/types';
import type { CascadeStep } from './pendings/cascade';
import type { PlayerText } from '../i18n/playerText';
import { avecLesTables, cleDeFixture } from './noyau.testkit';
import type { GenreDEtape } from './tablesPosees';
import { tablesDuJeu } from './tablesDuJeu';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const heros = (over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'h', label: 'Hilda', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 40, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    items: [], movement: 4, skills: [], ...structuredClone(over),
  }) as Combatant);
const INCONSCIENT = { conditions: [{ id: 'inconscient', value: 1 }] } as Partial<Combatant>;

const appliquer = (step: CascadeStep, hero?: Combatant) =>
  applierDe(step.kind)!(banc.getState, banc.setState, step, hero, { steps: [step], index: 0 });
const refusRagot = (h: Combatant) => refusNePeutTenter(h, { skill: { id: 'ragot' } });

/** Étape MONO de Ragot non tentable, montée par `monoStep` avec le refus de son porteur. */
const ragotSansJet = (kind: Extract<GenreDEtape, CombatStakeId>, hero: Combatant, label: PlayerText, meta: NonNullable<CascadeStep['meta']>): CascadeStep =>
  monoStep({
    id: kind, kind, label, actor: hero, difficulty: 'intermediaire', stake: combatStakeRef(kind),
    ligne: { test: { skill: { id: 'ragot' }, characteristic: 'sociabilite' }, refus: refusRagot(hero) },
    meta,
  })!;

describe('Poste de voyage : la meilleure compétence TENTABLE, sinon un échec sans jet (EDOC 053 l.5-7)', () => {
  it('travelActivitySpec : sans Métier (Cartographe), Art (Dessin), compétence de base groupée, est retenue (LDB 09 l.64)', () => {
    const spec = travelActivitySpec(heros(), activityById('etablir-cartes')!)!;
    expect(spec.test).toEqual({ skill: { id: 'art', spec: 'dessin' } });
    expect(spec.refus).toBeUndefined();
  });

  it('travelActivitySpec : avec Métier (Cartographe), c’est lui qui est retenu', () => {
    const spec = travelActivitySpec(heros({ skills: [{ id: 'metier', spec: 'cartographe', advances: 10 }] as Combatant['skills'] }), activityById('etablir-cartes')!)!;
    expect(spec.test).toEqual({ skill: { id: 'metier', spec: 'cartographe' } });
    expect(spec.refus).toBeUndefined();
  });

  it('travelActivitySpec : un héros Inconscient (LDB 16 l.113) ne peut tenter aucune compétence du poste — refus nommé', () => {
    const h = heros(INCONSCIENT);
    const spec = travelActivitySpec(h, activityById('rester-aux-aguets')!)!;
    expect(spec.test).toEqual({ skill: { id: 'perception' } });
    expect(spec.refus).toEqual(refusNePeutTenter(h, { skill: { id: 'perception' } }));
  });

  it('le refus d’une Activité inscrit au journal ne partage pas la Compétence de la donnée gelée (MyEdO/game#7186)', () => {
    const refus = garanti(travelActivitySpec(heros(INCONSCIENT), activityById('rester-aux-aguets')!)!.refus, 'rester-aux-aguets', 'refus');
    banc.getState().ecrireAuJournal(entreeDeRefus(refus));
    expect(banc.getState().journal.slice(-1)[0]).toMatchObject({ sorte: 'refus', raison: { quoi: { skill: { id: 'perception' } } } });
  });

  it('applyTravelActivityResult : ECHEC_SANS_JET → échec, Exténué, et rien de la réussite', () => {
    const def = activityById('plein-air')!;
    const r = applyTravelActivityResult(travelActivitySpec(heros(), def)!, def, ECHEC_SANS_JET);
    expect(r.success).toBe(false);
    expect(r.sl).toBe(ECHEC_SANS_JET.sl);
    expect(r.ops).toEqual([EXTENUE]);
    expect(r.roll).toBeUndefined();
  });

  describe('buildStageSteps puis la cascade : un posté Inconscient', () => {
    beforeEach(() => {
      banc.setState({
        party: [heros(INCONSCIENT)],
        journal: [],
        pendingCascade: null,
        travelPlan: { routeId: 'r', km: 24, etapes: 1, postes: { h: { activityId: 'rester-aux-aguets' } }, stage: { weather: 'beau', results: [] } } as never,
      });
    });

    it('sa rangée naît sans jet, témoin, avec son refus nommé', () => {
      const batch = buildStageSteps(banc.getState, banc.setState, 'groupe', 'beau', 'ete', 0).find((s) => s.kind === 'etapePosteEnBande')!;
      const part = batch.participants!.find((p) => p.id === 'h')!;
      expect(part.result).toBe(ECHEC_SANS_JET);
      expect(part.refus).toEqual(refusNePeutTenter(banc.getState().party[0], { skill: { id: 'perception' } }));
      expect(part.interactive).toBe(false);
    });

    it('validée, la rangée applique l’échec : Exténué (EDOC 053 l.7)', () => {
      const batch = buildStageSteps(banc.getState, banc.setState, 'groupe', 'beau', 'ete', 0).find((s) => s.kind === 'etapePosteEnBande')!;
      startCascade(banc.getState, banc.setState, { title: fixtureText('Étape'), purpose: 'test', steps: [batch] });
      banc.getState().jetValider('cascade');
      const hilda = banc.getState().party.find((h) => h.id === 'h')!;
      expect(hasCondition(hilda, 'extenue')).toBe(true);
    });
  });
});

describe('Activités en mer non tentables', () => {
  beforeEach(() => banc.setState({ party: [heros()], journal: [] }));

  it('seaActivityRefus : Métier (Cartographe), compétence avancée, ferme la Cartographie au seul héros qui ne l’a pas (MDG 80 l.27)', () => {
    const sans = heros();
    const avec = heros({ id: 'c', skills: [{ id: 'metier', spec: 'cartographe', advances: 10 }] as Combatant['skills'] });
    const carto = activityById('cartographie')!;
    expect(seaActivityRefus(banc.getState(), sans, carto)).toEqual(refusNePeutTenter(sans, { skill: { id: 'metier', spec: 'cartographe' } }));
    expect(seaActivityRefus(banc.getState(), avec, carto)).toBeUndefined();
  });

  // Porte de `CodexEdit.save` : la racine sérialisée du dataset, validée contre le schéma de son fichier.
  const enregistrement = () => validateDataset(datasetFile('activities'), datasetSerializeRoot('activities'), catalogueDuProcessus());

  it('Compendium : l’enregistrement refuse une Activité de contexte mer à Compétence libre — `SeaActivityPick` ne porte aucune Compétence choisie (MDG 80 l.3-37)', () => {
    expect(avecActivite(activiteMer(), enregistrement)).toBeNull();
    expect(avecActivite(activiteMer({ resolution: resolution({ libre: [{ id: 'orientation' }], difficulty: 'intermediaire' }) }), enregistrement))
      .toMatch(/veille-en-mer : une Activité de contexte mer ne déclare pas de Compétence libre/);
  });

  it('Compendium : l’enregistrement refuse un travail de mer hors de la mer', () => {
    expect(avecActivite(activiteMer({ contexts: ['auberge'], resolution: resolution(testDeclare(activiteMer())!, [{ type: 'cartographierLaMer' }]) }), enregistrement)).toMatch(/« cartographierLaMer » ne se joue que dans sa boucle \(mer\)/);
  });

  it('Compendium : l’enregistrement refuse une Activité de contexte mer dont l’échec donne Exténué (EDOC 053 l.7 ; MDG 80 l.3-37)', () => {
    expect(avecActivite(activiteMer(), enregistrement)).toBeNull();
    expect(avecActivite(activiteMer({ resolution: resolution(testDeclare(activiteMer())!, [], [[EXTENUE]]) }), enregistrement))
      .toMatch(/veille-en-mer : l’Exténué d’échec est celui des Activités de voyage/);
  });
});

describe('Ragot non tentable : la journée de recherche est perdue (LDB 59 l.50)', () => {
  beforeEach(() => banc.setState({ party: [heros()], journal: [], pendingCascade: null }));

  it('marchand-ragot : la journée passe, le réassort se tire sans bonus de recherche', () => {
    banc.setState({ merchant: { entityId: 'm', compagnie: banc.getState().compagnieDuGroupe, archetype: 'armurier', settlement: 'ville' } as never });
    const hero = banc.getState().party[0];
    const step = ragotSansJet('marchand-ragot', hero, t('mf.rechercheActive'), { entityId: 'm' });
    expect(step.refus).toEqual(refusRagot(hero));
    const avant = banc.getState().gameTime;
    const out = appliquer(step, hero);
    expect(banc.getState().gameTime).toBe(avant + MINUTES_PER_DAY);
    expect(out).toEqual({});
  });

  it('port-vente-ragot : aucun acheteur, aucune recherche d’acheteur enchaînée (MDG 81 l.59-65)', () => {
    const PORT = { taille: 4, richesse: 4, production: [] } as unknown as PortProfile;
    banc.setState({
      vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), cargo: [{ uid: 'lot-1', cargoId: 'bois-mer', enc: 40, basePriceGold: 10 }], lastVoyageMilles: 0 },
      port: { placeId: 'P', label: 'Port', port: PORT, offers: [] },
    } as never);
    const hero = banc.getState().party[0];
    const out = appliquer(ragotSansJet('port-vente-ragot', hero, t('port.buyerSearch'), { lotId: 'lot-1' }), hero);
    expect(out).toEqual({});
    expect(banc.getState().pendingCascade).toBeNull();
  });
});

describe('Psychologie non tentable : la source garde son emprise (LDB 21)', () => {
  const decl = { kind: 'peur' as const, sourceId: 'goule', sourceName: fixtureText('la Goule'), indice: 1 };
  const bande = (cle: 'psychologieDeRencontre' | 'psychologieDeCombat'): CascadeStep => {
    const champ = cle === 'psychologieDeRencontre' ? 'psychologieDeRencontre' : 'psychologieDeCombat';
    const hero = banc.getState().party[0];
    const ligne = rollStep({ actor: hero, test: { skill: { id: 'calme' } }, difficulty: 'intermediaire', refus: refusNePeutTenter(hero, { skill: { id: 'calme' } }) });
    return bandStep({ stake: { authored: 'Le Test.' }, id: cle, kind: cle, [champ]: decl }, [{ difficulty: 'intermediaire', teste: TESTE_DE_TEST, id: hero.id, interactive: true, result: null, ...ligne }])!;
  };

  beforeEach(() => banc.setState({ party: [heros(INCONSCIENT)], journal: [], battle: null }));

  const tombeSousLaPeur = (step: CascadeStep) => expect(step.participants![0].faits).toEqual([expect.objectContaining({ genre: 'psychologie', cible: banc.getState().party[0].id, id: 'peur', valeur: 1 })]);

  it('psychologieDeRencontre : la rangée sans jet porte l’échec de la Peur', () => {
    const step = bande('psychologieDeRencontre');
    appliquer(step);
    tombeSousLaPeur(step);
  });

  it('psychologieDeCombat : la rangée sans jet tombe sous la Peur, aucun DR de Calme cumulé', () => {
    const step = bande('psychologieDeCombat');
    appliquer(step);
    tombeSousLaPeur(step);
    expect(banc.getState().party[0].psychState).toEqual([expect.objectContaining({ type: 'peur', sourceId: 'goule', calmeDR: 0 })]);
  });
});

describe('SEAM `onOwnTestFailed` : un échec sans jet est un Test raté de son porteur (LDB 09 l.30 ; MSRC 56 l.9)', () => {
  /** Symptôme de fixture : sur un Test raté, Sonné à DR 0 exactement, À Terre à DR négatif — l'échec
   *  SANS JET est un échec de DR 0 (`ECHEC_SANS_JET`). */
  const SONDE = 'sonde-echec-sans-jet';
  const SYMPTOMES_LIVRES = [...symptoms];
  const porteur = (): Combatant => heros({
    diseases: [{ id: 'colique-de-test', phase: 'active', symptoms: [{ symptom: SONDE }], minutesLeft: 1e5, durationMinutes: 1e5 }],
  } as Partial<Combatant>);
  beforeEach(() => {
    setDataset('symptoms', [...SYMPTOMES_LIVRES, {
      id: SONDE, type: 'symptoms', label: 'Sonde',
      effects: [
        { trigger: 'onOwnTestFailed', on: 'soi', flow: { kind: 'si', condition: { kind: 'slThreshold', op: '==', value: 0 }, alors: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'condition', id: { id: 'sonne' } }] } } } },
        { trigger: 'onOwnTestFailed', on: 'soi', flow: { kind: 'si', condition: { kind: 'slThreshold', op: '<', value: 0 }, alors: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'condition', id: { id: 'a-terre' } }] } } } },
      ],
    } as never]);
    banc.recomposerSurLaBase();
    banc.setState({ party: [porteur()], journal: [], pendingCascade: null });
    avecLesTables({ appliers: { ...tablesDuJeu().appliers, 'mono-sans-jet': spyApplier([], () => null), 'bande-sans-jet': spyApplier([], () => null) } });
  });
  afterEach(() => { setDataset('symptoms', SYMPTOMES_LIVRES); banc.recomposerSurLaBase(); });

  it('étape MONO sans jet : le porteur subit l’effet de son Test raté, à DR 0', () => {
    const hero = banc.getState().party[0];
    const step = monoStep({
      id: 'mono-sans-jet', kind: cleDeFixture('mono-sans-jet'), label: t('mf.rechercheActive'), actor: hero, difficulty: 'intermediaire', stake: combatStakeRef('marchand-ragot'),
      ligne: { test: { skill: { id: 'ragot' } }, refus: refusRagot(hero) },
    })!;
    startCascade(banc.getState, banc.setState, { title: fixtureText('X'), purpose: 'test', steps: [step] });
    banc.getState().jetValider('cascade');
    expect(hasCondition(banc.getState().party[0], 'sonne'), 'Test raté à DR 0 : Sonné posé par le symptôme').toBe(true);
    expect(hasCondition(banc.getState().party[0], 'a-terre'), 'aucun DR négatif').toBe(false);
  });

  it('rangée de BANDE sans jet : SON porteur subit l’effet de son Test raté, à DR 0', () => {
    const hero = banc.getState().party[0];
    const ligne = rollStep({ actor: hero, test: { skill: { id: 'ragot' } }, difficulty: 'intermediaire', refus: refusRagot(hero) });
    startCascade(banc.getState, banc.setState, { title: fixtureText('X'), purpose: 'test', steps: [bandStep({ stake: { authored: 'Le Test.' }, id: 'bande-sans-jet', kind: cleDeFixture('bande-sans-jet') }, [{ difficulty: 'intermediaire', teste: TESTE_DE_TEST, id: hero.id, interactive: true, result: null, ...ligne }])!] });
    banc.getState().jetValider('cascade');
    expect(hasCondition(banc.getState().party[0], 'sonne'), 'Test raté à DR 0 : Sonné posé par le symptôme').toBe(true);
    expect(hasCondition(banc.getState().party[0], 'a-terre'), 'aucun DR négatif').toBe(false);
  });
});
