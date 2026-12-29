import { libelleOuAbsence, rangeesNommees } from '../data';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { destineeDe, talentDeDestinee } from '../engine/acquisitionTalents';
import { catalogueDu } from '../engine/catalogueDu';
import { cibleEnVue } from '../data/schemas/catalogue/libelles';
import { entiteDeLaCause } from '../engine/fortune';
import { entreeDeDonnee } from '../engine/journal';
import { campOf, estPersonnageJoueur } from '../engine/relations';
import { fortuneMax, reserveEstFermee } from '../engine/talentEffects';
import {
  effectRef,
  type CauseDuDeces,
  type Combatant,
  type Destinee,
} from '../engine/types';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { purposeDeLaCascadeEnCours, pushStep } from './cascade';
import { compagnieDeLaPlace, herosPlaces, placeDuHeros } from './compagnies';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Get, Set } from './flowTypes';
import { acteursEnJeu, ecrireActeur, inBattleId, porteurParId } from './monde/combatants';
import type { IdParticipantDeCampagne } from './participantsDeCampagne';
import { WORLD_STEP_OWNER, type CascadeStep } from './pendings/cascade';
import { recapDe } from './recapLine';
import { recitDeLaRangee } from './recitDeRangee';
import { choiceStep } from './rollSeam';
import { estTenueParUnSiege } from './sieges';
import { joueurDe, ouvrirLeDroit, partDuSuccesseur, transmettre } from './succession';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { nomDuMembre, nomEnVue } from './visionDuGroupe';

type Prophetie = { nature: 'convenue'; texte: string } | Extract<Destinee, { nature: 'table' }>;

/** Le Talent qui a prédit la mort (`talent`), et la part des PX du défunt quand c'est elle qu'il laisse (`px`), sinon un
 *  Point de Destin. LDB 10 l.315 ; CRB 021 l.203 ; CRB 004 l.21 */
export interface DossierDeDestinee {
  nom: PlayerText;
  talent: { id: string };
  px?: number;
  prophetie: Prophetie;
  cause: CauseDuDeces;
  allies: string[];
  participantId?: IdParticipantDeCampagne;
  issue: 'attente' | 'conforme' | 'ecartee';
}

function prophetieEnVigueur(p: Destinee | undefined): Prophetie | undefined {
  if (p?.nature === 'convenue') return { nature: p.nature, texte: p.texte };
  if (p?.nature === 'table') return { nature: p.nature, rangee: p.rangee };
  return undefined;
}

function alliesDuDefunt(s: Jeu, defunt: Combatant, compagnie: ReturnType<typeof compagnieDeLaPlace>): string[] {
  return herosPlaces(s).flatMap((h) => {
    if (h.id === defunt.id || !estPersonnageJoueur(h)) return [];
    const effectif = porteurParId(s, h.id) ?? h;
    if (effectif.dead || campOf(effectif) !== campOf(defunt)) return [];
    const place = placeDuHeros(s, h.id);
    return place && compagnieDeLaPlace(s, place) === compagnie ? [h.id] : [];
  });
}

/** Les personnages joueurs morts pour de bon, à leur copie en jeu : le mort d'une bataille de masse attend sa victoire. */
export function defuntsDesJoueurs(s: Jeu): Combatant[] {
  const combatDeMasseProvisoire = !!s.massBattle?.combatScene && s.battle?.over !== 'victoire';
  const enJeu = acteursEnJeu(s);
  return herosPlaces(s).flatMap((h) => {
    if (!estPersonnageJoueur(h) || (combatDeMasseProvisoire && inBattleId(s.battle, h.id))) return [];
    const defunt = enJeu.find((c) => c.id === h.id) ?? h;
    return defunt.dead && defunt.deces ? [defunt] : [];
  });
}

/** Ce qui dit qu'un défunt peut avoir paru (`defuntsDesJoueurs`) : un combattant muté EN PLACE est publié par le champ qui
 *  le porte (`touchActors`). */
export const ENTREES_DES_DOSSIERS = ['net', 'party', 'compagnies', 'detenus', 'battle', 'massBattle', 'possessions', 'serieSubie', 'sequence', 'pnjsHeberges', 'dossiersDeDestinee', 'catalogue'] as const satisfies readonly (keyof (Jeu & CatalogueDeLaPartie))[];

/** Les dossiers des défunts neufs d'une compagnie que tient un siège (`estTenueParUnSiege`). LDB 10 l.315 ; CRB 021 l.203 ; CRB 004 l.21 */
export function nouveauxDossiersDeDestinee(s: Jeu & Partial<CatalogueDeLaPartie>): Record<string, DossierDeDestinee> {
  if (s.net.mode === 'invite') return {};
  const cat = catalogueDu(s);
  const nouveautes: [string, DossierDeDestinee][] = [];
  for (const defunt of defuntsDesJoueurs(s)) {
    if (!defunt.deces || Object.prototype.hasOwnProperty.call(s.dossiersDeDestinee, defunt.id)) continue;
    const talent = talentDeDestinee(defunt, cat);
    const prophetie = talent && prophetieEnVigueur(destineeDe(defunt, cat));
    const place = prophetie && placeDuHeros(s, defunt.id);
    if (!place || !estTenueParUnSiege(s, compagnieDeLaPlace(s, place))) continue;
    const participantId = joueurDe(s.succession, defunt.id);
    const { a: _, ...cause } = defunt.deces;
    nouveautes.push([defunt.id, {
      nom: nomDuMembre(s, defunt),
      talent: { id: talent.talentId },
      ...(talent.succession === 'px' ? { px: partDuSuccesseur(defunt) } : {}),
      prophetie,
      cause: structuredClone(cause),
      allies: talent.chanceDesAllies ? alliesDuDefunt(s, defunt, compagnieDeLaPlace(s, place)) : [],
      ...(participantId === undefined ? {} : { participantId }),
      issue: 'attente',
    }]);
  }
  return Object.fromEntries(nouveautes);
}

const talentDuDossier = ({ talent: { id } }: DossierDeDestinee) => ({ category: 'talents', id });

function entreeDeLaCause(s: Jeu, d: DossierDeDestinee) {
  const { cause } = d;
  const genre = cause.genre;
  const auteur = genre === 'coup' && cause.assaillantId && nomEnVue(s, cause.assaillantId);
  const entite = entiteDeLaCause(cause);
  const cible = effectRef({ source: entite });
  const source = cible && cibleEnVue(cible);
  return entreeDeDonnee(talentDuDossier(d), { nature: 'causeDeDestinee', genre, ...(auteur ? { auteur } : {}), ...(source ? { source } : {}) });
}

export const GENRES_D_ETAPE = ['choixDeDestinee'] as const;
const INSTRUCTION = GENRES_D_ETAPE[0];

/** Ce que la mort prédite rapporte (`effetsDeLaConcordance`, `transmettre`). */
const suitesDeLaConcordance = (d: DossierDeDestinee): string => [
  ...(d.allies.length ? [t('instructionDestinee.chanceDesAllies')] : []),
  d.px === undefined ? t('instructionDestinee.destinDuSuivant') : t('instructionDestinee.pxDuSuivant', { px: d.px }),
].join(' ');

export function ouvrirLesInstructionsDeDestinee(s: Jeu, set: Set, dossiers: Record<string, DossierDeDestinee>): void {
  for (const [defuntId, d] of Object.entries(dossiers)) {
    const prophetie = d.prophetie;
    const rangee = prophetie.nature === 'table' ? rangeesNommees().find((r) => r.rangee.id === prophetie.rangee)?.rangee : undefined;
    const prediction = prophetie.nature === 'convenue'
      ? prophetie.texte
      : recitDeLaRangee(s, prophetie.rangee) ?? rangee?.desc ?? libelleOuAbsence(rangee && { label: rangee.label ?? rangee.id }, 'rangee', prophetie.rangee);
    pushStep(set, () => choiceStep({
      id: `instruction-destinee-${defuntId}`,
      kind: INSTRUCTION,
      label: t('instructionDestinee.titre', { nom: d.nom }),
      actorId: WORLD_STEP_OWNER,
      options: [
        { key: 'conforme', label: t('instructionDestinee.conforme'), detail: suitesDeLaConcordance(d) },
        { key: 'ecartee', label: t('instructionDestinee.ecartee') },
      ],
      outcome: recapDe([
        entreeDeDonnee(talentDuDossier(d), { nature: 'prophetieDeDestinee', prediction }),
        entreeDeLaCause(s, d),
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
  const effets = choix === 'conforme' ? effetsDeLaConcordance(s, d, id, s.catalogue) : {};
  set({ ...effets, dossiersDeDestinee });
  if (choix === 'conforme' && d.px !== undefined) transmettre(get, set, { id, nom: d.nom }, 'mort', d.px);
}

function effetsDeLaConcordance(s: Jeu, d: DossierDeDestinee, defuntId: string, cat: Catalogue) {
  const plafonds = new Map<string, number>();
  for (const allieId of d.allies) {
    const h = porteurParId(s, allieId) ?? placeDuHeros(s, allieId)?.heros;
    if (h && !h.dead && !reserveEstFermee(h, 'fortune', cat)) plafonds.set(allieId, fortuneMax(h));
  }
  const acteurs = plafonds.size ? ecrireActeur(s, [...plafonds.keys()], (h) => ({ ...h, fortune: plafonds.get(h.id) })) : {};
  return { ...acteurs, ...(d.px === undefined ? { succession: ouvrirLeDroit(s.succession, defuntId, { don: 'destin' }) } : {}) };
}

export const TABLES = {
  appliers: { choixDeDestinee: instruire } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
