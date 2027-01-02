/**
 * L'HUMEUR DES LIEUX (MyEdO/game#7672) : ce que les habitants d'un lieu pensent de qui le tient, sur ses jauges de porteur `lieu`
 * (`jauges.json`). Une jauge naît au premier mécontentement, se recalcule à sa cadence, et s'oublie revenue à sa base. Aux
 * paliers les plus bas, des hommes du lieu refusent de servir (`postesRefuses`). EERC 108 l.5-39
 */
import type { EtatDesPostes, Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { IdDeCompagnie } from './designations';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import type { EffectifDuLieu } from '../data/schemas/grammaire/effectif';
import type { ConstatDeJauge, ConstatDuLieu } from '../data/schemas/grammaire/jauge';
import { catalogueDu } from '../engine/catalogueDu';
import { nombreDHommes } from '../engine/effectifs';
import { fromBrass, PA_PER_SC, type Money } from '../engine/money';
import {
  echeancesDeLaJauge,
  etatDeLaJauge,
  facteurDeLaJauge,
  jaugesDuPorteur,
  noterLeFacteur,
  palierAtteint,
  recalculer,
  type EtatDeJauge,
  type Jauge,
} from '../engine/jauges';
import { regle } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { payerLesGages, refusDuMontant } from './bourseFlow';
import { compagnieParId } from './compagnies';
import { ecrireAuLieu } from './etatsDesLieux';
import { commandeLeLieu, hommesDuLieuEntier, postesRefuses, rappelerLesEquipes } from './garde';
import { desDuRecalcul, etapeDuRecalcul } from './jaugesALaPorte';
import { jaugesDuLieu } from './paysDuLieu';
import { WORLD_STEP_OWNER } from './pendings/cascade';
import { refuserGeste } from './refusVisible';
import { openSequence } from './rollSeam';
import { stepPrecision } from './libellesDeJet';
import type { BuiltCascadeStep } from './stepBrand';
import { designeLeLieu, placeById } from './worldMap';
import type { GestesDe } from './classesDesActions';

/** Écrit l'état `etat` de la jauge `jauge` du lieu `lieu` ; `undefined` l'oublie. */
export const ecrireLaJauge = (get: Get, set: Set, lieu: IdDeLieu, jauge: Jauge, etat: EtatDeJauge | undefined): void =>
  ecrireAuLieu(get, set, 'postesDesLieux', lieu, (tenu) => {
    const { jauges, ...e }: EtatDesPostes = tenu ?? {};
    const { [jauge.id]: _avant, ...autres } = jauges ?? {};
    const apres = etat ? { ...autres, [jauge.id]: etat } : autres;
    return Object.keys(apres).length ? { ...e, jauges: apres } : e;
  });

/** Note au lieu `lieu` le facteur `facteur` de la jauge `jauge`, au prochain recalcul ; la jauge naît s'il ne la tenait pas. EERC 108 l.5 */
export function noterAuLieu(get: Get, set: Set, lieu: IdDeLieu, jauge: Jauge, facteur: string): void {
  const s = get();
  const etat = etatDeLaJauge(s.postesDesLieux[lieu]?.jauges, jauge, s.gameTime);
  ecrireLaJauge(get, set, lieu, jauge, noterLeFacteur(etat, jauge, facteurDeLaJauge(jauge, facteur)));
}

/** Note au lieu `lieu` le constat `fait`, sur chaque jauge de lieu qu'il déplace. */
export function constaterAuLieu(get: Get, set: Set, lieu: IdDeLieu, fait: ConstatDuLieu): void {
  for (const jauge of jaugesDuLieu(catalogueDu(get()))) {
    for (const c of jauge.circonstances ?? []) if (c.fait === fait) noterAuLieu(get, set, lieu, jauge, c.facteur.id);
  }
}

/** Le facteur que `jauge` attache au constat `fait` est-il noté sur `etat`. PUR. */
const estNote = (jauge: Jauge, etat: EtatDeJauge, fait: ConstatDuLieu): boolean =>
  !!jauge.circonstances?.some((c) => c.fait === fait && etat.notes?.includes(c.facteur.id));

/** Le Guet du lieu `lieu` est-il au complet à son poste, hors des travaux ; `undefined` : le lieu ne le compte pas. PUR. DSLF 084 l.9 */
function guetAuComplet(s: Jeu, lieu: IdDeLieu): boolean | undefined {
  const { guet, effectif } = placeById(s.worldMap!, lieu)!;
  return guet && nombreDHommes(effectif, 'guet') >= guet.complet;
}

/** Aucun malheur de la guerre n'est-il noté sur `etat`. PUR. */
const estEnPaix = (jauge: Jauge, etat: EtatDeJauge): boolean => !(['pille', 'bataille', 'assiege', 'detrousse'] as const).some((fait) => estNote(jauge, etat, fait));

/** Le lieu `lieu` compte-t-il des soldats ou des hommes du Guet, dont nul ne manque. PUR. */
function gardeAuComplet(s: Jeu, lieu: IdDeLieu): boolean {
  const deGarde = (e: EffectifDuLieu | undefined) => nombreDHommes(e, 'garnison') + nombreDHommes(e, 'guet');
  return deGarde(hommesDuLieuEntier(s, lieu)) > 0 && deGarde(s.postesDesLieux[lieu]?.manquants) === 0;
}

/** Les constats qui se lisent au lieu à l'échéance d'une jauge ; les autres se notent quand ils ont lieu (`constaterAuLieu`). EERC 108 l.17 */
const LUS_A_L_ECHEANCE: Partial<Record<ConstatDeJauge, (s: Jeu, lieu: IdDeLieu, jauge: Jauge, etat: EtatDeJauge) => boolean>> = {
  sansCorvee: (_s, _lieu, jauge, etat) => !estNote(jauge, etat, 'corvee'),
  guetAuComplet: (s, lieu) => guetAuComplet(s, lieu) === true,
  guetDegarni: (s, lieu) => guetAuComplet(s, lieu) === false,
  enPaix: (_s, _lieu, jauge, etat) => estEnPaix(jauge, etat),
  garde: (s, lieu, jauge, etat) => estEnPaix(jauge, etat) && gardeAuComplet(s, lieu),
};

/** Les facteurs (ids) que l'échéance en cours de la jauge `jauge` du lieu `lieu` compte : ceux des constats qui s'y lisent, puis ceux qui sont
 *  notés sur son état `etat` ; vide où elle ne se compte pas. PUR. EERC 108 l.5 */
export function facteursAttendus(s: Jeu, lieu: IdDeLieu, jauge: Jauge, etat = s.postesDesLieux[lieu]?.jauges?.[jauge.id]): string[] {
  if (!etat) return [];
  const lus = (jauge.circonstances ?? []).filter((c) => LUS_A_L_ECHEANCE[c.fait]?.(s, lieu, jauge, etat)).map((c) => c.facteur.id);
  return [...new Set([...lus, ...etat.notes ?? []])];
}

/** Le fait `humeur-du-lieu`, ou `pays-du-lieu` d'une jauge de pays, au journal du tour quand la jauge `jauge` du lieu `lieu` passe de `avant` à `apres` et atteint un palier. */
export function direLHumeur(get: Get, lieu: IdDeLieu, jauge: Jauge, avant: number, apres: number): void {
  const s = get();
  const palier = palierAtteint(jauge, avant, apres);
  if (palier) s.ecrireAuJournal({ sorte: 'tour', fait: { genre: jauge.porteur === 'pays' ? 'pays-du-lieu' : 'humeur-du-lieu', numero: s.tourDeCampagne!.numero, lieu: designeLeLieu(s.worldMap, lieu), palier: { id: palier.id, nom: palier.label } } });
}

/** Ouvre à la clôture d'un tour le recalcul des jauges des lieux dont les habitants sont mécontents (`recalculer`), à chaque échéance
 *  franchie ; leurs dés en une séquence, ceux d'un lieu qu'une compagnie commande (`commandeLeLieu`) à qui la tient, les autres joués d'office.
 *  Valeur maison. EERC 108 l.5-29 */
export function compterLHumeur(get: Get, set: Set): void {
  const cat = catalogueDu(get());
  const steps: BuiltCascadeStep[] = [];
  for (const { id: lieu, label } of get().worldMap?.places ?? []) {
    const commandant = get().compagnies.find((c) => commandeLeLieu(get(), lieu, c));
    for (const jauge of jaugesDuLieu(cat)) {
      const s = get();
      const porte = s.postesDesLieux[lieu]?.jauges?.[jauge.id];
      let etat = porte;
      for (const quand of porte ? echeancesDeLaJauge(porte, jauge, s.gameTime, cat) : []) {
        const avant = etat!;
        const recalcul = recalculer(avant, jauge, facteursAttendus(s, lieu, jauge, avant), quand);
        etat = recalcul.etat;
        if (!recalcul.dus.length) direLHumeur(get, lieu, jauge, avant.score, etat.score);
        for (const { label: quoi, de, meta } of desDuRecalcul({ ...recalcul, jauge })) {
          steps.push(garanti(etapeDuRecalcul(`humeur-${lieu}-${steps.length}`, commandant ? WORLD_STEP_OWNER : lieu, {
            label: stepPrecision(dataLabel(label), dataLabel(quoi)), de, meta: { ...meta, lieu, ...(commandant ? { compagnie: commandant.id } : {}), differeLaSuite: true },
          }), lieu, 'dé du recalcul'));
        }
      }
      if (etat && etat !== porte) ecrireLaJauge(get, set, lieu, jauge, etat);
    }
  }
  if (steps.length) openSequence(get, set, { title: t('tour.humeur.titre'), purpose: 'test', steps });
}

/** Ce que l'humeur comptée fait au tour : une jauge revenue à sa base sans rien de noté s'oublie, et les hommes des postes qui refusent
 *  de servir quittent les travaux. EERC 104 l.7-9 ; EERC 109 l.28 */
export function suivreLHumeur(get: Get, set: Set): void {
  const cat = catalogueDu(get());
  for (const { id: lieu } of get().worldMap?.places ?? []) {
    for (const jauge of jaugesDuLieu(cat)) {
      const etat = get().postesDesLieux[lieu]?.jauges?.[jauge.id];
      if (etat && etat.score >= jauge.base && !etat.notes?.length) ecrireLaJauge(get, set, lieu, jauge, undefined);
    }
    const refusent = postesRefuses(get(), lieu);
    if (refusent.length) rappelerLesEquipes(get, set, lieu, refusent);
  }
}

/** Ce que coûte d'indemniser les habitants du lieu `lieu` : l'`indemnite-des-habitants-pistoles` par homme qu'il compte. PUR. Valeur maison. EERC 108 l.13 */
export const indemniteDuLieu = (s: Pick<Jeu, 'worldMap' | 'postesDesLieux'> & Partial<CatalogueDeLaPartie>, lieu: IdDeLieu): Money =>
  fromBrass(nombreDHommes(hommesDuLieuEntier(s, lieu)) * regle('indemnite-des-habitants-pistoles', catalogueDu(s)) * PA_PER_SC);

/** Ce qui refuse à la compagnie `id` d'indemniser les habitants du lieu où elle se tient : en combat, sous une rencontre révélée ; une
 *  compagnie inconnue, en route ou hors carte ; un lieu dont elle n'est ni le tenant, elle ou l'un des siens, ni le chef d'un poste ; des
 *  habitants qui ne réclament rien, ou que la semaine a déjà indemnisés ; une bourse trop courte ; `null` : elle peut les payer. PUR. EERC 108 l.13 */
export function refusDIndemniser(s: Jeu & Partial<CatalogueDeLaPartie>, id: IdDeCompagnie): RaisonDuRefus | null {
  if (s.battle) return { motif: 'tourApresLeCombat' };
  if (s.tourDeCampagne?.rencontres.length) return { motif: 'tourRevele' };
  const c = compagnieParId(s, id);
  if (!c) return { motif: 'compagnieHorsDeLaPartie' };
  const compagnie = dataLabel(c.label);
  if (!c.position || !s.worldMap) return { motif: 'compagnieHorsCarte', compagnie };
  const { lieu } = c.position;
  if (!commandeLeLieu(s, lieu, c)) return { motif: 'lieuNonCommande', compagnie };
  const portees = s.postesDesLieux[lieu]?.jauges ?? {};
  const tenues = jaugesDuPorteur('lieu', catalogueDu(s)).filter((j) => portees[j.id] && j.circonstances?.some((x) => x.fait === 'indemnise'));
  if (!tenues.length) return { motif: 'habitantsCalmes' };
  if (tenues.every((j) => estNote(j, portees[j.id], 'indemnise'))) return { motif: 'dejaIndemnises' };
  return refusDuMontant(s, indemniteDuLieu(s, lieu), { compagnie: id });
}

/** Les actions que `creerActionsDeLHumeur` joue. */
export interface ActionsDeLHumeur {
  /** La compagnie `compagnie` indemnise les habitants mécontents du lieu où elle se tient et qu'elle commande, à ses frais (`indemniteDuLieu`,
   *  noyau/humeurDesLieux). Refus DIT (`refusDIndemniser`). EERC 108 l.13 */
  indemniserLesHabitants: (compagnie: IdDeCompagnie) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  indemniserLesHabitants: { classe: 'invité', qui: 'compagnieArg0' },
} as const satisfies GestesDe<ActionsDeLHumeur>;

/** Le verbe de l'humeur des lieux. */
export function creerActionsDeLHumeur(get: Get, set: Set) {
  return {
    indemniserLesHabitants: (compagnie: IdDeCompagnie) => {
      const s = get();
      const refus = refusDIndemniser(s, compagnie);
      if (refus) return void refuserGeste(get, set, refus);
      const { lieu } = compagnieParId(s, compagnie)!.position!;
      payerLesGages(get, set, indemniteDuLieu(s, lieu), { libelle: t('bourse.source.indemnite') }, { compagnie });
      constaterAuLieu(get, set, lieu, 'indemnise');
    },
  } satisfies FabriqueDuNoyau;
}
