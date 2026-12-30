import { detentionDe } from '../compagnies';
import { cleDeProgression } from '../../engine/modeleDeProgression';
import { offertASonEdition as offertSousLeCatalogue } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import { refusDAcces, walkFlow } from '../../engine/flowCore';
import type { ConfierUneActivite, Flow as FlowDeScene } from '../../data/schemas/defs-scenes/effets';
import { refusDAccesDuPreneur } from '../interactionsDExploration';
import { peutTenter, refusNePeutTenter } from '../../engine/skills';
import { reparationParUnHeros } from '../../engine/repair';
import type { ContexteDeTest, Combatant } from '../../engine/types';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { fromBrass } from '../../engine/money';
import { RESOLVER_OWNER, activityById } from '../../engine/activities';
import type { ActivityDef } from '../../engine/equipageDEtape';
import type { ResolverOf } from '../../engine/activities';
import { ciblesDeDressage } from '../dressage';
import { conditionCtxDe, payeursDeLAmende, refusDuMontant } from '../bourseFlow';
import { nomDe } from '../../engine/nom';
import type { CiblesDActivite, CiblesChoisies } from './cibles';
import type { EtatDInterlude } from './etat';
import { objetASpecialiser } from './specialisations';
import { objetAComposer, commandeDOuvrage, possessionAuChoix, bornesDeLaMise } from './objetCompose';
import { sortesABatir } from './contacts';
import { viseUnEtablissement } from './benedictions';
import { rembourseLaDette, developpementDuPreneur } from './entreprises';
import { retireUnTraitAuChoix } from './cibles';

/** Le contexte du Test d'un travail sur une armure : la réparer, jamais l'ajuster. CRB 021 l.688 */
export const contexteDuTravail = (travail: CiblesDActivite['armures'][number]): { contexte?: ContexteDeTest } => (travail.pour ? {} : { contexte: 'reparation' });

/** Pourquoi `h` ne peut pas faire le travail `travail` sur une armure (`ciblesDActivite`) : son Métier, qu'il ne peut pas tenter, puis ses outils et son atelier. LDB 63 l.64 */
export function refusDuTravail(s: EtatDInterlude, h: Combatant, travail: CiblesDActivite['armures'][number] | undefined): RaisonDuRefus | null {
  const reparation = travail && reparationParUnHeros(travail.item, catalogueDu(s), travail.pour);
  if (!reparation) return null;
  return peutTenter(h, { skill: reparation.metier, ...contexteDuTravail(travail) }, catalogueDu(s)) ? refusDAcces(reparation, conditionCtxDe(s)) : refusNePeutTenter(h, { skill: reparation.metier });
}

export function refusDeDressage(s: EtatDInterlude, h: Combatant, def: ActivityDef, opts: CiblesChoisies, choisie: boolean): RaisonDuRefus | null {
  const animaux = ciblesDeDressage(s, h, def);
  if (!animaux.length) return { motif: 'aucunAnimalADresser', qui: nomDe(h) };
  if (opts.animalUid === undefined && !choisie) return null;
  const animal = animaux.find((x) => x.bete.uid === opts.animalUid);
  if (!animal) return { motif: 'choixAFaire', choix: 'animal' };
  if (!choisie) return null;
  return animal.disciplines.some((d) => d.id === opts.disciplineId) ? null : { motif: 'choixAFaire', choix: 'discipline' };
}

/** Comment s'ouvre une Activité d'interlude : par le catalogue sur la meilleure de ses compétences déclarées (`voie`), par
 *  le catalogue sur une valeur que le résolveur dérive (`derivee`), par le catalogue sans Test (`sansTest` : une Activité
 *  sans Test ni résolveur), ou jamais par le catalogue (`horsCatalogue` : une issue de bande, ou un verbe qui la joue). */
type OuvertureDActivite = 'voie' | 'derivee' | 'sansTest' | 'horsCatalogue';
const OUVERTURE: Record<ResolverOf<'interlude'>, Exclude<OuvertureDActivite, 'sansTest'>> = {
  income: 'derivee', learnTalent: 'derivee', identify: 'derivee', entrainement: 'derivee',
  mecenat: 'voie', ritualFocus: 'derivee', masterWeapon: 'derivee', identifyByResearch: 'voie', memorizeDiscount: 'voie',
  combatTraining: 'voie', punchausen: 'voie', knowledgeResearch: 'derivee', reputation: 'derivee',
  dissensionScout: 'voie', dissensionEmeute: 'voie', invention: 'voie', dressageAnimal: 'derivee',
  reparationDArmure: 'derivee',
  passageDeNiveau: 'horsCatalogue', changementDeCarriere: 'horsCatalogue', commande: 'horsCatalogue', rachatDeFaveur: 'horsCatalogue',
  evasion: 'voie', amende: 'derivee',
};

/** L'ouverture de `def` : sans résolveur, sa meilleure compétence, ou sans Test s'il n'en déclare pas ; un résolveur hors
 *  interlude ne s'y ouvre pas. */
export function ouvertureDe(def: ActivityDef): OuvertureDActivite {
  if (!def.resolver) return def.tests?.length || def.freeSkill ? 'voie' : 'sansTest';
  return RESOLVER_OWNER[def.resolver] === 'interlude' ? OUVERTURE[def.resolver as ResolverOf<'interlude'>] : 'horsCatalogue';
}

/** Refus de payer l'amende du détenu `h` : il n'en doit aucune, ou les bourses de ses payeurs (`payeursDeLAmende`) ne la
 *  couvrent pas. DSLF 090 l.9, l.29 */
export function refusDeLAmende(s: EtatDInterlude, h: Combatant): RaisonDuRefus | null {
  const detenu = detentionDe(s, h.id);
  return detenu?.amende === undefined ? { motif: 'sansAmende', qui: nomDe(h) } : refusDuMontant(s, fromBrass(detenu.amende), payeursDeLAmende(s, detenu));
}

const porteUnTest = (flow: FlowDeScene): boolean => !walkFlow(flow, (n) => (n.kind === 'test' ? 'stop' : undefined));

/** La composition de l'Activité `def` demande-t-elle un choix à son preneur (`refusDeComposer`) ? */
const demandeUnChoix = (def: ActivityDef & { flow: FlowDeScene }, cat: Catalogue): boolean =>
  objetASpecialiser(def.flow, cat) !== undefined || objetAComposer(def) !== undefined || commandeDOuvrage(def) !== undefined || sortesABatir(def).length > 0
  || viseUnEtablissement(def) || possessionAuChoix(def) !== undefined || bornesDeLaMise(def) !== undefined || rembourseLaDette(def)
  || developpementDuPreneur(def) !== undefined || retireUnTraitAuChoix(def);

/** Le Test que jette l'exécutant à qui se confie le Flow `flow` : le sien, ou celui dont un `si` dispense qui l'a déjà gagné
 *  (un expert connu, un Contact du preneur) ; `undefined` sans Test de tête. MyEdO/game#7489 */
export function testConfie(flow: FlowDeScene): Extract<FlowDeScene, { kind: 'test' }> | undefined {
  const tete = flow.kind === 'si' && flow.sinon && !porteUnTest(flow.alors) ? flow.sinon : flow;
  return tete.kind === 'test' ? tete : undefined;
}

/** Ce qui empêche l'Effet `e` de se jouer quel que soit l'employeur : son Activité sans Flow, d'un Flow qui n'est pas un
 *  Test simple, à son propre prix, dont la composition demande un choix, ou dont la cible à désigner manque ou n'en est aucune des natures ; un `revers` qui porte un Test, ou qui suit un Test secret. LDB 23 l.116 ; MyEdO/game#7489 */
export function fautesDeLActiviteConfiee({ activite, target: cible, revers }: Pick<ConfierUneActivite, 'activite' | 'target' | 'revers'>, cat: Catalogue): string[] {
  const def = activityById(activite.id, cat);
  const flow = def?.flow;
  const confie = flow && testConfie(flow);
  const simple = confie && !confie.test.opposed && !('chacun' in confie.test) && !confie.test.crewTestType && !confie.test.ou && !porteUnTest(confie.reussite) && !porteUnTest(confie.echec);
  return [
    ...(!def ? ['Activité inexistante'] : !flow ? ['cette Activité n’a pas de Flow à confier'] : !simple ? ['le Flow de cette Activité n’est pas un Test simple']
      : def.price ? ['cette Activité a son propre prix, que l’offre ne prend pas']
      : demandeUnChoix({ ...def, flow }, cat) ? ['la composition de cette Activité demande un choix à son preneur'] : []),
    ...(def?.designe && !cible ? ['cette Activité demande une cible, que l’offre ne désigne pas']
      : cible && !def?.designe?.some((n) => n in cible) ? ['la cible désignée n’est pas de celles de cette Activité'] : []),
    ...(revers && porteUnTest(revers) ? ['le `revers` porte un Test, que l’employeur jetterait'] : []),
    ...(revers && confie?.test.secret ? ['le `revers` suit le Test secret de cette Activité, dont il trahirait l’issue'] : []),
  ];
}

/** Ceux que l'Activité `def`, prise par `heroId`, attend encore pour jouer son Flow : aucun, ou, prise en commun (`enCommun`), les
 *  autres héros vivants du groupe à qui elle est ouverte et qui l'ont prise moins de fois que lui cet interlude, cette prise
 *  comptée. PUR. LSS 42 l.116 */
export function attendusEnCommun(s: EtatDInterlude, heroId: string, def: ActivityDef): Combatant[] {
  if (!def.enCommun) return [];
  const prises = (id: string) => (s.interlude?.perHero[id]?.activitesPrises ?? []).filter((x) => x === def.id).length;
  return s.party.filter((h) => h.id !== heroId && !h.dead && s.interlude?.perHero[h.id] && prises(h.id) <= prises(heroId)
    && offertSousLeCatalogue(def, cleDeProgression(h), catalogueDu(s)) && !refusDAccesDuPreneur(s, def, h));
}
