/** Le rédacteur commun du journal du noyau : la phrase qu'un hôte affiche pour une entrée (#4574). */
import { pluriel, t, type MsgKey } from '../i18n';
import { garanti } from '../lib/garanti';
import {
  CHAR_LABELS, conditionLabel, formatMoney, fromBrass, libelleDuStatut, nomDeSource, refLabel, tonDuFait,
  type DureeDEtat, type EntreeDuJournal, type FaitApplique, type FaitDAcquisition, type FaitDeBlessures, type FaitDEtat, type RecapTone,
} from '../noyau/index';

/** Les genres de fait que le journal dit par une phrase : un genre neuf s'y déclare ; les autres sont muets. */
const GENRE_AVEC_LIGNE: Readonly<Record<FaitApplique['genre'], boolean>> = {
  blessures: true, avantage: true, etat: true, corruption: true, argent: true, standing: true, trainDeVie: true, acquisition: true, px: true, effet: true, planDInvention: true, localisation: false, prix: false, objet: false,
};

/** Le nom de l'objet d'une acquisition : son libellé au catalogue, ou le nom de son profil personnalisé. */
export const libelleDeLObjetRecu = (objet: FaitDAcquisition['objet']): string => ('trapping' in objet ? objet.nom : objet.custom);

/** La phrase qu'un hôte affiche pour `e` ; `null` pour un fait muet par son genre. */
export function redigerLEntree(e: EntreeDuJournal): string | null {
  const texte = redigerSansRattache(e);
  return texte !== null && e.rattache ? t('journal.rattache', { texte }) : texte;
}

/** La phrase d'une entrée sans la marque de son rattachement : celle qu'un hôte range sous l'entrée qu'elle détaille. */
export function redigerSansRattache(e: EntreeDuJournal): string | null {
  const texte = e.sorte === 'ligne' ? e.texte : e.sorte === 'donnee' ? texteDeDonnee(e) : texteDuFait(e.fait, e.nom, e.source);
  return texte !== null && e.deFixe ? `${texte} ${t('journal.deFixe')}` : texte;
}

function texteDeDonnee(e: Extract<EntreeDuJournal, { sorte: 'donnee' }>): string {
  const { cible, detail } = e;
  if (detail?.nature === 'evenementRegional') return t('if.regionalLine', { roll: detail.jet, label: detail.libelle });
  if (detail?.nature === 'recolteSansRegion') return t('if.marcheRegionInconnue');
  if (detail?.nature === 'prixDesAlimentsSansRegion') return t('if.prixDesAlimentsRegionInconnue');
  const libelle = refLabel(cible.category, { id: cible.id });
  if (detail?.nature === 'destinee') return t('if.destineePredite', { name: detail.nom, label: libelle });
  if (detail?.nature === 'prophetieDeDestinee') return t('instructionDestinee.prophetie', { prediction: detail.prediction });
  if (detail?.nature === 'causeDeDestinee') {
    const source = detail.source && refLabel(detail.source.category, { id: detail.source.id });
    const { genre, auteur } = detail;
    const cause = genre === 'coup' && auteur ? t('instructionDestinee.coupAuteur', { auteur })
      : genre === 'maladie' ? t('instructionDestinee.maladie', { nom: source ?? '' })
        : genre === 'effet' && source ? t('instructionDestinee.effetSource', { nom: source }) : t(`instructionDestinee.${genre}`);
    return t('instructionDestinee.cause', { cause });
  }
  if (detail?.nature === 'disciplineApprise') return t('if.disciplineApprise', { animal: detail.animal, discipline: libelle });
  if (detail?.nature === 'betePerdue') return t(detail.issue === 'perdue' ? 'if.monturePerdue' : 'if.animalMort', { animal: detail.animal });
  if (detail?.nature === 'diviniteTiree') return detail.devots.length
    ? t('op.tirageDeDivinite', { dieu: libelle, devots: detail.devots.join(', ') })
    : t('op.tirageDeDivinite.sansDevot', { dieu: libelle });
  return libelle;
}

/** LE ton d'une entrée : celui authoré d'une ligne, celui du camp que vise un fait (`tonDuFait`), neutre pour une donnée. */
export function tonDeLEntree(e: EntreeDuJournal): RecapTone {
  return e.sorte === 'fait' ? tonDuFait(e.fait) : e.sorte === 'ligne' ? e.ton ?? 'neutre' : 'neutre';
}

/** Le fragment d'une durée bornée, en Rounds ou à l'horloge. */
function texteDeDuree(d: Exclude<DureeDEtat, { parRound: number }>): string {
  if ('rencontre' in d) return t('op.frag.finDeRencontre');
  if ('minutes' in d) {
    const min = d.minutes;
    return min >= 60 ? t('op.frag.heures', { n: Math.round(min / 60), s: min >= 120 ? 's' : '' }) : t('op.frag.minutes', { n: min });
  }
  return t('op.frag.plafondDeRounds', { n: d.rounds, s: d.rounds > 1 ? 's' : '' });
}

function texteDEtat(f: FaitDEtat, name: string, source: string | undefined): string {
  const cond = conditionLabel(f.id);
  const d = f.duree;
  if (f.porte) {
    const src = f.porte.src ? refLabel(f.porte.src.category, { id: f.porte.src.id }) : t('cond.derivedSrcFallback');
    if (f.valeur <= 0) return t('cond.derivedLoss', { name, cond, src });
    return t('cond.derivedGain', { name, cond, src, duree: d && !('parRound' in d) ? ` (${texteDeDuree(d)})` : '' });
  }
  if (f.verrouLeve) return t('cond.lockReleased', { name, cond });
  if (f.valeur < 0) return t('op.etatRetire', { name, what: f.tous ? t('op.etatsTous') : t('op.etatsCertains', { n: -f.valeur }), cond });
  if (d && 'parRound' in d) return t('op.etatParRound', { name, v: d.parRound, cond, src: nomDeSource({ label: source }) });
  const v = f.valeur;
  if (d) return t('op.etatTemporaire', { name, v, cond, roundsTxt: texteDeDuree(d) });
  return t('op.etat', { name, v, cond });
}

function texteDesBlessures(f: FaitDeBlessures, name: string): string {
  if (f.valeur >= 0) return t(f.vol ? 'op.volDeVie' : 'op.soin', { name, n: f.valeur });
  const m = f.mitigation;
  const mitig = m == null ? '' : m === 'sans' ? t('op.frag.sansAttenuation')
    : ` (${m.pa === 'touches' ? t('op.frag.paTouches') : t('op.frag.paIgnores')}, ${m.be === 'deduit' ? t('op.frag.beDeduit') : t('op.frag.beIgnore')})`;
  return t('op.blessures', { name, n: -f.valeur, mitig });
}

const TEXTE_D_EFFET = {
  bonusDeDr: { pose: 'op.bonusDeDr' },
  chanceInterdite: { pose: 'op.chanceInterdite' },
  maladresseIgnoree: { pose: 'op.maladresseIgnoree', retire: 'cf.maladresseIgnoree' },
  effetDurable: { pose: 'op.effetDurable', retire: 'op.effetDurableLeve' },
  modificateurDAttaqueSubie: { pose: 'op.modificateurDAttaqueSubie' },
  aura: { pose: 'op.auraPosee' },
} satisfies Record<Extract<FaitApplique, { genre: 'effet' }>['effet'], { pose: MsgKey; retire?: MsgKey }>;

/** La phrase d'un fait : `name`, le nom de sa cible à sa naissance ; `source`, le libellé du lot qui l'applique
 *  (`nomDeSource`). `null` pour un genre muet (`GENRE_AVEC_LIGNE`). */
function texteDuFait(f: FaitApplique, name: string, source?: string): string | null {
  if (!GENRE_AVEC_LIGNE[f.genre]) return null;
  switch (f.genre) {
    case 'blessures': return texteDesBlessures(f, name);
    case 'avantage':
      if (f.valeur < 0) return t('op.avantageDepense', { name });
      return f.complete ? t('op.avantageComplete', { name, n: f.total }) : t('op.gainDAvantage', { name, n: f.valeur, s: pluriel(f.valeur) });
    case 'etat': return texteDEtat(f, name, source);
    case 'corruption':
      if ('contre' in f) return t('cor.phaWard', { name });
      return f.valeur <= 0
        ? t('op.corruptionRetiree', { name, delta: f.valeur, total: f.total })
        : t('op.corruptionAjoutee', { name, amount: f.valeur, s: f.valeur > 1 ? 's' : '', total: f.total });
    case 'argent': {
      const montant = formatMoney(fromBrass(Math.abs(f.valeur)));
      // LDB 22 l.36
      if (f.pct !== undefined) return t('if.purseLoss', { name, pct: f.pct, money: montant });
      return t('op.argent', { name, sens: f.valeur > 0 ? t('op.argent.gagne') : t('op.argent.perd'), montant, src: nomDeSource({ label: source }) });
    }
    case 'standing': return f.raison === 'revenus' ? t('if.standingRegagne', { name })
      : t(f.valeur > 0 ? 'trainDeVie.regagne' : 'trainDeVie.perdu', { name, statut: libelleDuStatut(f.statut) });
    case 'trainDeVie': return t('trainDeVie.manque', { name, cost: formatMoney(fromBrass(-f.valeur)) });
    case 'acquisition': return t('op.objetDonne', { name, count: f.valeur > 1 ? `${f.valeur}× ` : '', item: libelleDeLObjetRecu(f.objet), src: nomDeSource({ label: source }) });
    case 'px': return t('op.px', { name, n: f.valeur });
    case 'planDInvention': {
      const label = refLabel('trappings', { id: f.ouvrage });
      return f.valeur === 1 ? t('if.inventionPlanOk', { name, label, dr: f.bonus }) : t('if.inventionPlanKo', { name, label });
    }
    case 'effet': {
      const textes: { pose: MsgKey; retire?: MsgKey } = TEXTE_D_EFFET[f.effet];
      const cle = f.valeur > 0 ? textes.pose : garanti(textes.retire, f.effet, 'texte d’un effet retiré');
      return t(cle, { name, ...(f.caracteristique ? { what: CHAR_LABELS[f.caracteristique] } : {}), ...(f.modificateur !== undefined ? { mod: `${f.modificateur >= 0 ? '+' : ''}${f.modificateur}` } : {}), src: nomDeSource({ label: source }) });
    }
    default: return null;
  }
}
