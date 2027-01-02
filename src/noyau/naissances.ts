/**
 * LES NAISSANCES (#7589) : les dés qu'une fiche demande à sa source (`SourceDeDes`) passent par la porte, un par étape de
 * monde, la face de la graine d'avance. L'entité de scène naît à la première entrée du groupe, et sa fiche se garde si une
 * face la change (`garderLesFichesDesPnj`) ; la bête ou le serviteur possédé, à son acquisition, et garde ses faces et sa dotation ; l'individu qu'un flux
 * fait naître, juste avant lui, et ses faces vont à la suite du flux ; de même la bande d'une embuscade, à son entrée, et la
 * bête qui naît en Personnage, une fois ses choix faits.
 */
import type { PlayerText } from '../i18n/playerText';
import type { Combatant } from '../engine/types';
import type { SourceDeDes } from '../engine/dice';
import type { Get, Set } from './flowTypes';
import type { CascadeStep, PendingCascade } from './pendings/cascade';
import type { Suite } from './pendings/cloture';
import type { SujetDeNaissance, SujetBande, SujetFamilier, SujetIndividus, SuiteDeNaissance } from './pendings/designation';
import type { SceneEntity } from './monde/scene';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { dangersDeLaRoute, effectifMax, tirerUneBande, type Bande } from './bandeDeRencontre';
import { dataLabel } from '../data/schemas/dataLabel';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { naitreEnPersonnage } from '../engine/naissanceDuFamilier';
import { nomDe } from '../engine/nom';
import { estVivante, possessionLabel } from '../engine/possession';
import { confierALaSequenceDeLaFenetre } from './sequenceOuverte';
import { runCascadeImmediate } from './piloteDeCascade';
import { desDeLaGrappe, groupeDe } from './effets/ops';
import { jouerLesClotures } from './effets/suites';
import { garderLesFichesDesPnj } from './combatPlacement';
import { ficheDuPersonnage, ficheDuPnjDeScene, ficheGardee, nomDEntite, pnjAuPreset } from './monde/sceneNpc';
import { ficheDeLaBete, naitreAuxTraits } from './monde/spawn';
import { ficheDeLEngage } from './creation/engagement';
import { objetDuNarratif, presetDuNarratif } from './monde/resolveursDuNarratif';
import { dieStep } from './etapesSansTest';
import { sourceAuxFaces, sourceDeLaGraine } from './rollSeam';
import { stepDetail } from './libellesDeJet';
import type { BuiltCascadeStep } from './stepBrand';
import { metaDesVoyageurs } from './voyageursDuTrajet';
import { estDuBord } from './registresDuBord';

const NAISSANCE = 'naissance';

/** La fiche du PNJ `ent` aux dés de `des`. */
function ficheDuNe(get: Get, ent: SceneEntity, des: SourceDeDes): Combatant | undefined {
  const { campaignNarratif, catalogue } = get();
  return ficheDuPersonnage(ent, presetDuNarratif(campaignNarratif), des, objetDuNarratif(campaignNarratif, catalogue), catalogue);
}

/** Les étapes des jets que `deriver` demande encore, les faces `faces` tombées, dans la grappe `groupe` du sujet `sujet`,
 *  dites sous le nom que `nommer` rend. */
function etapesDesJets(groupe: string, sujet: SujetDeNaissance, faces: ReadonlyMap<string, number>, deriver: (des: SourceDeDes) => unknown, nommer: (des: SourceDeDes) => string | undefined): BuiltCascadeStep[] {
  const { des, jets } = sourceAuxFaces(faces);
  deriver(des);
  const dus = jets();
  const nom = dus.length ? nommer(des) : undefined;
  return dus.filter(({ cle }) => !faces.has(cle)).map(({ cle, spec: { n, sides }, libelle, graine }) => garanti(dieStep({
    id: `${NAISSANCE}-${groupe}-${cle}`, kind: NAISSANCE, label: nom ? stepDetail(dataLabel(nom), libelle) : libelle, icon: 'navigation/des', worldOwner: true,
    spec: { n, sides }, forcedRoll: graine,
    meta: { ...('individus' in sujet && sujet.compagnie !== undefined && metaDesVoyageurs({ compagnie: sujet.compagnie })), deDeNaissance: { ...sujet, graine }, opsDeCle: cle, opsDeGroupe: `${NAISSANCE}-${groupe}` },
  }), cle, 'dé de naissance'));
}

/** La bête ou le serviteur possédé `uid`. */
const beteDe = (get: Get, uid: string) => get().possessions.filter(estVivante).find((p) => p.uid === uid);

/** Le sujet dont les faces vont à une suite. */
const aUneSuite = (sujet: SujetDeNaissance): sujet is SujetIndividus | SujetBande | SujetFamilier => 'individus' in sujet || 'flux' in sujet || 'choix' in sujet;

/** La bande que les dangers de la route de `sujet` opposent au groupe aux dés de `des` ; vide sans danger.
 *  MyEdO/game#7502 */
export function bandeDeLaRoute(get: Get, { route, flux }: Pick<SujetBande, 'route' | 'flux'>, des: SourceDeDes): Bande {
  const { worldMap, catalogue } = get();
  const dangers = worldMap && dangersDeLaRoute(worldMap, { id: route }, catalogue);
  return dangers ? tirerUneBande(des(flux), dangers.candidats, { valeur: dangers.valeur, effectifMax: effectifMax(catalogue) }, catalogue) : [];
}

/** Les étapes des jets que la naissance de `sujet` attend encore, les faces `faces` tombées ; aucune pour un PNJ ou une
 *  bête qui n'est plus. */
function etapesDeLaNaissance(get: Get, sujet: SujetDeNaissance, faces: ReadonlyMap<string, number>): BuiltCascadeStep[] {
  const { campaignNarratif, catalogue, scene } = get();
  if ('individus' in sujet) {
    return sujet.individus.flatMap((ne) => {
      const deriver = (des: SourceDeDes) => ('engage' in ne ? ficheDeLEngage(ne.engage, ne.id, des, catalogue)
        : 'preset' in ne ? garanti(pnjAuPreset(ne.preset, ne.id, presetDuNarratif(campaignNarratif), des, objetDuNarratif(campaignNarratif, catalogue), catalogue), ne.preset, 'preset du PNJ')
          : naitreAuxTraits(ne.porteur, ne.ajoutes ?? [], ne.id, des, { sansBourse: ne.sansBourse }, catalogue).c);
      return etapesDesJets(sujet.individus[0].id, sujet, faces, deriver, (des) => nomDe(deriver(des)));
    });
  }
  if ('flux' in sujet) return etapesDesJets(sujet.flux, sujet, faces, (des) => bandeDeLaRoute(get, sujet, des), () => undefined);
  if ('choix' in sujet) {
    const { naissance: { bete: uid, creation }, choix } = sujet;
    const p = beteDe(get, uid);
    return p?.nature === 'bete' ? etapesDesJets(`personnage-${uid}`, sujet, faces, (des) => naitreEnPersonnage(p, choix, des, catalogue, creation), () => possessionLabel(p, catalogue)) : [];
  }
  if ('bete' in sujet) {
    const p = beteDe(get, sujet.bete);
    return p ? etapesDesJets(p.uid, sujet, faces, (des) => ficheDeLaBete(p, undefined, des, catalogue), () => possessionLabel(p, catalogue)) : [];
  }
  const ent = scene?.id === sujet.sceneId ? scene.entities.find((e) => e.id === sujet.entite) : undefined;
  return ent ? etapesDesJets(ent.id, sujet, faces, (des) => ficheDuNe(get, ent, des), (des) => nomDEntite(ent, presetDuNarratif(campaignNarratif), des, catalogue)) : [];
}

/** Fait tomber les dés d'`etapes` sur place, ou les arrête au siège du monde quand il les fixe (`attendUnVraiChoix`) :
 *  les étapes jouées, `undefined` quand l'une d'elles attend. */
const faireTomber = (get: Get, set: Set, etapes: BuiltCascadeStep[], title: PlayerText): CascadeStep[] | undefined =>
  runCascadeImmediate(get, set, etapes, { title, purpose: 'sequence', rowSurface: 'tirages', arret: 'vraisChoix' });

/** Fait naître les PNJ de la scène du groupe à sa première entrée (`Jeu.scenesNees`), ceux que rien ne garde encore : leurs
 *  dés tombent sur place, ou s'arrêtent au siège du monde quand il les fixe (`attendUnVraiChoix`). */
export function ouvrirLesNaissances(get: Get, set: Set): void {
  const { scene, scenesNees } = get();
  if (!scene || scenesNees.includes(scene.id)) return;
  set({ scenesNees: [...scenesNees, scene.id] });
  faireNaitre(get, set, scene.id, scene.entities.flatMap((ent) => (ent.kind === 'personnage' ? [ent.id] : [])));
}

/** Fait naître les PNJ `entites` de la scène `sceneId`, celle du groupe, ceux que rien ne garde encore, hors des gens de son
 *  bord, que leur registre tient ; ceux qui ont faim se gardent, et le temps passe sur eux (`journeesDesGardes`). #7589 ; TT 10 l.195 */
export function faireNaitre(get: Get, set: Set, sceneId: string, entites: readonly string[]): void {
  const aNaitre = entites.filter((entite) => !estDuBord(entite) && !ficheGardee(get(), sceneId, entite));
  const etapes = aNaitre.flatMap((entite) => etapesDeLaNaissance(get, { sceneId, entite }, new Map()));
  const affames = aNaitre.flatMap((entite) => {
    const fiche = ficheDuPnjDeScene(get(), entite, null);
    return fiche?.hunger ? [fiche] : [];
  });
  if (affames.length) garderLesFichesDesPnj(get, set, affames);
  if (etapes.length) faireTomber(get, set, etapes, t('naissance.titre'));
}

/** Fait naître à son acquisition l'individu de la bête ou du serviteur possédé `uid` : sa dotation va dans son sac à la graine, puis aux
 *  faces de ses dés, qui se gardent sur sa possession (`conclure`). LDB 77 l.107 ; #7589 ; #6267 ; #6536 */
export function ouvrirLaNaissanceDeLaBete(get: Get, set: Set, uid: string): void {
  conclure(get, set, { bete: uid }, new Map(), false, []);
  const etapes = etapesDeLaNaissance(get, { bete: uid }, new Map());
  if (etapes.length) faireTomber(get, set, etapes, dataLabel(possessionLabel(garanti(beteDe(get, uid), uid, 'bête acquise'), get().catalogue)));
}

/** Tire les dés que demandent les fiches des individus de `sujet`, sa bande ou sa bête, puis joue `suite` à leurs faces : aussitôt quand ils
 *  tombent sur place, sinon à la clôture de leur séquence, qui fait attendre la suite de l'appelant (`differeLaSuite`).
 *  #7589 */
export function ouvrirLesNaissancesPuis(get: Get, set: Set, sujet: Omit<SujetIndividus, 'suite'> | Omit<SujetBande, 'suite'> | Omit<SujetFamilier, 'suite'>, suite: SuiteDeNaissance): void {
  const etapes = etapesDeLaNaissance(get, sujet, new Map());
  const jouees = etapes.length ? faireTomber(get, set, etapes, garanti(etapes[0].label, etapes[0].id, 'libellé du dé de naissance')) : [];
  if (jouees) return jouerLesClotures(get, set, [{ ...suite, faces: Object.fromEntries(jouees.flatMap((x) => (x.meta?.opsDeCle && x.de?.result ? [[x.meta.opsDeCle, x.de.result.total]] : []))) }]);
  const ids = etapes.map((x) => x.id);
  set(({ pendingCascade: c }) => ({
    pendingCascade: c && { ...c, participants: c.participants.map((x) => (ids.includes(x.id) ? { ...x, meta: { ...x.meta, differeLaSuite: true, deDeNaissance: { ...sujet, suite, graine: garanti(x.meta?.deDeNaissance, x.id, 'naissance').graine } } } : x)) },
  }));
}

/** Confie `suite` à la clôture des naissances encore ouvertes de la scène du groupe et des bêtes possédées ; `false` sans
 *  elles : l'appelant la joue. */
export function confierAuxNaissances(get: Get, set: Set, suite: Suite): boolean {
  const { scene, pendingCascade, suspendedCascades } = get();
  const deLaScene = (c: PendingCascade): boolean => c.participants.some(({ meta }) => meta?.deDeNaissance && ('bete' in meta.deDeNaissance || ('sceneId' in meta.deDeNaissance && meta.deDeNaissance.sceneId === scene?.id)));
  const avecLaSuite = (c: PendingCascade): PendingCascade => ({ ...c, apresSequence: [...(c.apresSequence ?? []), ...suite] });
  if (pendingCascade && deLaScene(pendingCascade)) {
    set({ pendingCascade: avecLaSuite(pendingCascade) });
    return true;
  }
  const rang = suspendedCascades.findIndex(deLaScene);
  if (rang >= 0) set({ suspendedCascades: suspendedCascades.map((c, i) => (i === rang ? avecLaSuite(c) : c)) });
  return rang >= 0;
}

/** Garde la fiche que `ent` tient des faces `faces`, et écrit à l'entité le nom qu'elles lui donnent (`nomDEntite`). */
function garderLeNouveauNe(get: Get, set: Set, ent: SceneEntity, faces: ReadonlyMap<string, number>): void {
  const { campaignNarratif, catalogue } = get();
  const presetDe = presetDuNarratif(campaignNarratif);
  const { des } = sourceAuxFaces(faces);
  const label = nomDEntite(ent, presetDe, des, catalogue);
  if (label !== nomDEntite(ent, presetDe, sourceDeLaGraine, catalogue)) {
    set((s) => ({ scene: s.scene && { ...s.scene, entities: s.scene.entities.map((e) => (e.id === ent.id ? { ...e, label } : e)) } }));
  }
  garderLesFichesDesPnj(get, set, [garanti(ficheDuNe(get, ent, des), ent.id, 'fiche du nouveau-né')]);
}

/** Garde ce que les faces `faces` font du sujet de `naissance`, sa grappe tombée : la bête ou le serviteur garde ses faces, et les objets
 *  et les sets d'armes que sa fiche lui donne remplacent ceux nés avec elle (`possessionDeDepart`) ; un PNJ, sa
 *  fiche si une face y est `posee` ; des individus, d'une bande ou d'une bête en Personnage, elles vont à leur suite, confiée à la séquence avec `reste`. */
function conclure(get: Get, set: Set, naissance: SujetDeNaissance, faces: ReadonlyMap<string, number>, posee: boolean, reste: Suite): void {
  if ('bete' in naissance) {
    const { catalogue } = get();
    set((s) => ({
      possessions: s.possessions.map((p) => {
        if (p.uid !== naissance.bete || !estVivante(p)) return p;
        const { items = [], loadouts, activeLoadoutId } = ficheDeLaBete(p, undefined, sourceAuxFaces(faces).des, catalogue);
        return {
          ...p, items: [...p.items.filter((i) => i.possessionDeDepart !== p.uid), ...items],
          ...(loadouts ? { corps: { ...p.corps, loadouts, activeLoadoutId } } : {}),
          ...(faces.size ? { faces: Object.fromEntries(faces) } : {}),
        };
      }),
    }));
  } else if (aUneSuite(naissance)) {
    if (naissance.suite) confierALaSequenceDeLaFenetre(get(), [{ ...naissance.suite, faces: Object.fromEntries(faces) }, ...reste]);
  } else if (posee) {
    const { scene } = get();
    const ent = scene?.id === naissance.sceneId ? scene.entities.find((e) => e.id === naissance.entite) : undefined;
    if (ent) garderLeNouveauNe(get, set, ent, faces);
  }
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [NAISSANCE] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** APPLIER d'un dé de naissance : une face posée relit les jets de sa grappe, qui, finie, se garde (`conclure`). La
     *  suite de l'appelant va au dernier dé de la grappe, puis à la clôture de la séquence. */
    [NAISSANCE]: (get, set, step, _hero, { steps, index }) => {
      const { graine: _graine, ...sujet } = garanti(step.meta?.deDeNaissance, step.id, 'naissance');
      const posee = (x: CascadeStep): boolean => x.de?.result?.roll !== x.meta?.deDeNaissance?.graine;
      const sienne = (x: CascadeStep): boolean => !!x.meta?.deDeNaissance && groupeDe(x) === groupeDe(step);
      const [tombees, reste] = [steps.slice(0, index + 1), steps.slice(index + 1)];
      const faces = desDeLaGrappe(step, { steps, index });
      const suite = [step, ...reste.filter(sienne)].flatMap((x) => x.meta?.apresSuite ?? []);
      const relues = posee(step) ? etapesDeLaNaissance(get, sujet, faces).map((x, i, a) => ({
        ...x, meta: { ...x.meta, ...(step.meta?.differeLaSuite ? { differeLaSuite: true as const } : {}), ...(suite.length && i === a.length - 1 ? { apresSuite: suite } : {}) },
      })) : undefined;
      const attendues = relues ?? reste.filter(sienne);
      if (!attendues.length) conclure(get, set, sujet, faces, tombees.some((x) => sienne(x) && posee(x)), suite);
      return {
        ...(relues ? { insert: [...relues, ...reste.filter((x): x is BuiltCascadeStep => !sienne(x))], stopSequence: true as const } : {}),
        ...(suite.length && aUneSuite(sujet) ? { suite: [] } : {}),
      };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
