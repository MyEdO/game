import { libelleOuAbsence, rangeesNommees } from '../data';
import { talentAcquisitions } from '../engine/acquisitionTalents';
import { entreeDeDonnee } from '../engine/journal';
import { campOf, estUnHeros } from '../engine/relations';
import { fortuneMax } from '../engine/talentEffects';
import {
  CATEGORY_BY_SOURCE_KIND,
  type CauseDuDeces,
  type Combatant,
  type Destinee,
} from '../engine/types';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { purposeDeLaCascadeEnCours, pushStep } from './cascade';
import { compagnieDeLaPlace, herosPlaces, placeDuHeros } from './compagnies';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { ecrireActeur, inBattleId, porteurParId } from './monde/combatants';
import type { IdParticipantDeCampagne } from './participantsDeCampagne';
import { WORLD_STEP_OWNER, type CascadeStep } from './pendings';
import { recapDe } from './recapLine';
import { choiceStep } from './rollSeam';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { nomDuMembre, nomEnVue } from './visionDuGroupe';

type Prophetie = { nature: 'convenue'; texte: string } | Extract<Destinee, { nature: 'table' }>;

/** CRB 021 l.203 ; CRB 004 l.21 */
export interface DossierDeDestinee {
  nom: PlayerText;
  prophetie: Prophetie;
  cause: CauseDuDeces;
  allies: string[];
  participantId?: IdParticipantDeCampagne;
  issue: 'attente' | 'conforme' | 'ecartee';
}

const estPersonnageJoueur = (h: Combatant): boolean =>
  h.kind === 'heros' && estUnHeros(h) && !h.aiControlled && h.patron === undefined;

function prophetieEnVigueur(p: Destinee | undefined): Prophetie | undefined {
  if (p?.nature === 'convenue') return { nature: p.nature, texte: p.texte };
  if (p?.nature === 'table') return { nature: p.nature, rangee: p.rangee };
  return undefined;
}

function alliesDuDefunt(s: Jeu, defunt: Combatant, compagnie: ReturnType<typeof compagnieDeLaPlace>, places: Combatant[]): string[] {
  return places.flatMap((h) => {
    if (h.id === defunt.id || !estPersonnageJoueur(h)) return [];
    const effectif = porteurParId(s, h.id) ?? h;
    if (effectif.dead || campOf(effectif) !== campOf(defunt)) return [];
    const place = placeDuHeros(s, h.id);
    return place && compagnieDeLaPlace(s, place) === compagnie ? [h.id] : [];
  });
}

/** CRB 021 l.203 ; CRB 004 l.21 */
export function nouveauxDossiersDeDestinee(s: Jeu): Record<string, DossierDeDestinee> {
  if (s.net.mode === 'invite') return {};
  const places = herosPlaces(s);
  const nouveautes: [string, DossierDeDestinee][] = [];
  const { titulaireParHeros } = s.successionDeDestinee;
  const combatDeMasseProvisoire = !!s.massBattle?.combatScene && s.battle?.over !== 'victoire';
  for (const personnage of places) {
    if (!estPersonnageJoueur(personnage) || Object.prototype.hasOwnProperty.call(s.dossiersDeDestinee, personnage.id)) continue;
    if (combatDeMasseProvisoire && inBattleId(s.battle, personnage.id)) continue;
    const defunt = porteurParId(s, personnage.id) ?? personnage;
    if (!defunt.dead || !defunt.deces || !talentAcquisitions(defunt, 'destinee-5e')) continue;
    const prophetie = prophetieEnVigueur(defunt.destinee);
    const place = placeDuHeros(s, defunt.id);
    if (!prophetie || !place) continue;
    const participantId = Object.prototype.hasOwnProperty.call(titulaireParHeros, defunt.id) ? titulaireParHeros[defunt.id] : undefined;
    nouveautes.push([defunt.id, {
      nom: nomDuMembre(s, defunt),
      prophetie,
      cause: structuredClone(defunt.deces),
      allies: alliesDuDefunt(s, defunt, compagnieDeLaPlace(s, place), places),
      ...(participantId === undefined ? {} : { participantId }),
      issue: 'attente',
    }]);
  }
  return Object.fromEntries(nouveautes);
}

const talentDestinee = { category: 'talents', id: 'destinee-5e' };

function entreeDeLaCause(s: Jeu, cause: CauseDuDeces) {
  const genre = cause.genre;
  const auteur = genre === 'coup' && cause.assaillantId && nomEnVue(s, cause.assaillantId);
  const source = genre === 'maladie' ? { category: 'maladies', id: cause.maladieId }
    : genre === 'effet' && cause.source ? { category: CATEGORY_BY_SOURCE_KIND[cause.source.kind], id: cause.source.id } : undefined;
  return entreeDeDonnee(talentDestinee, { nature: 'causeDeDestinee', genre, ...(auteur ? { auteur } : {}), ...(source ? { source } : {}) });
}

export const GENRES_D_ETAPE = ['choixDeDestinee'] as const;
const INSTRUCTION = GENRES_D_ETAPE[0];

export function ouvrirLesInstructionsDeDestinee(s: Jeu, set: Set, dossiers: Record<string, DossierDeDestinee>): void {
  for (const [defuntId, d] of Object.entries(dossiers)) {
    const prophetie = d.prophetie;
    const rangee = prophetie.nature === 'table' ? rangeesNommees().find((r) => r.rangee.id === prophetie.rangee)?.rangee : undefined;
    const prediction = prophetie.nature === 'convenue'
      ? prophetie.texte
      : rangee?.desc ?? libelleOuAbsence(rangee && { label: rangee.label ?? rangee.id }, 'rangee', prophetie.rangee);
    pushStep(set, () => choiceStep({
      id: `instruction-destinee-${defuntId}`,
      kind: INSTRUCTION,
      label: t('instructionDestinee.titre', { nom: d.nom }),
      actorId: WORLD_STEP_OWNER,
      options: [
        { key: 'conforme', label: t('instructionDestinee.conforme') },
        { key: 'ecartee', label: t('instructionDestinee.ecartee') },
      ],
      outcome: recapDe([
        entreeDeDonnee(talentDestinee, { nature: 'prophetieDeDestinee', prediction }),
        entreeDeLaCause(s, d.cause),
      ]),
      meta: { defuntId, differeLaSuite: true },
    }), purposeDeLaCascadeEnCours);
  }
}

export function rattraperLesInstructionsDeDestinee(s: Jeu, set: Set): void {
  if (s.net.mode === 'invite') return;
  const enCours = [s.pendingCascade, ...s.suspendedCascades].flatMap((cascade) => cascade?.participants ?? []);
  const ouvertes = new Set(enCours.flatMap((e) => e.kind === INSTRUCTION && !e.committed ? [e.meta?.defuntId] : []));
  const absentes = Object.fromEntries(Object.entries(s.dossiersDeDestinee)
    .filter(([id, d]) => d.issue === 'attente' && !ouvertes.has(id)));
  ouvrirLesInstructionsDeDestinee(s, set, absentes);
}

function instruire(get: Get, set: Set, step: CascadeStep): void {
  const s = get();
  const id = step.meta?.defuntId;
  const choix = step.chosen;
  if (s.net.mode === 'invite' || id === undefined || (choix !== 'conforme' && choix !== 'ecartee')
    || !Object.prototype.hasOwnProperty.call(s.dossiersDeDestinee, id)) return;
  const d = s.dossiersDeDestinee[id];
  if (d.issue !== 'attente') return;
  const dossiersDeDestinee: Jeu['dossiersDeDestinee'] = { ...s.dossiersDeDestinee, [id]: { ...d, issue: choix } };
  const effets = choix === 'conforme' ? effetsDeLaConcordance(s, d, id) : {};
  set({ ...effets, dossiersDeDestinee });
}

function effetsDeLaConcordance(s: Jeu, d: DossierDeDestinee, defuntId: string) {
  const plafonds = new Map<string, number>();
  for (const allieId of d.allies) {
    const h = porteurParId(s, allieId) ?? placeDuHeros(s, allieId)?.heros;
    if (h && !h.dead) plafonds.set(allieId, fortuneMax(h));
  }
  const acteurs = plafonds.size ? ecrireActeur(s, [...plafonds.keys()], (h) => ({ ...h, fortune: plafonds.get(h.id) })) : {};
  const succession = s.successionDeDestinee;
  const droits = d.participantId === undefined || succession.droits.some((droit) => droit.defuntId === defuntId)
    ? succession.droits
    : [...succession.droits, { defuntId, participantId: d.participantId }];
  return { ...acteurs, successionDeDestinee: { ...succession, droits } };
}

export const TABLES = {
  appliers: { choixDeDestinee: instruire } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
