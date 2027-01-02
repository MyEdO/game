/** Les dés au journal : ce que dit la ligne d'un Test ou d'une opposition, entière ou en bref. */
import { deElide, t, type MsgKey } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { avecSigne } from '../lib/avecSigne';
import {
  ACTIONS,
  libelleDeDifficulte,
  stepDetail,
  stepPrecision,
  strandingPenalty,
  testSkillLabel,
  type ContexteDuJet,
  type EntreeDuJournal,
  libelleDeLEntite,
  type CampDuJet,
  type SujetDuCamp,
  type VerdictDuJet,
  type EffectSource,
  type SourceDuFait,
  coeurDeLaPartie,
} from '../noyau/index';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** Le nom de ce qui applique un lot (`SourceDuFait`) : son libellé quand la donnée en porte un, à défaut celui de son entité. */
export const libelleDeLaSource = (s: SourceDuFait, cat: Catalogue = catalogueDuProcessus()): PlayerText => (s.entite ? s.libelle ?? libelleDeLEntite(s.entite, cat) : s.libelle);

/** L'action du registre que nomme l'entité d'un geste. */
export const actionDeLEntite = ({ kind, id }: EffectSource): (typeof ACTIONS)[number] | undefined => (kind === 'action' ? ACTIONS.find((a) => a.id === id) : undefined);

const STUPEFIANT = { reussite: 'jet.succesStupefiant', echec: 'jet.echecStupefiant' } as const satisfies Record<VerdictDuJet, MsgKey>;

/** Le palier Stupéfiant d'un Test tombé, à son verdict. LDB 12 l.104-114, l.127 */
export const libelleDuStupefiant = (verdict: VerdictDuJet): string => t(STUPEFIANT[verdict]);

/** Le DR `dr` d'un camp : signé, suivi du DR accordé quand il y en a un, puis de son palier Stupéfiant et de sa
 *  réussite d'office. */
function drDuCamp(c: CampDuJet, dr: number): string {
  const signe = `${avecSigne(dr)}${c.drAccorde ? `+${c.drAccorde}` : ''}`;
  const palier = c.stupefiant ? t('casc.drStupefiant', { dr: signe, palier: libelleDuStupefiant(c.stupefiant) }) : signe;
  return c.sansDe ? t('casc.drDOffice', { dr: palier }) : palier;
}

/** Ce que nomme un Test : sa Compétence ou sa Caractéristique, ou la Puissance d'une armée (ADE II 29 l.11). */
const nomDuTeste = (teste: Extract<SujetDuCamp, { teste: unknown }>['teste']): PlayerText => ('puissance' in teste ? t('ecran.bataille.puissance') : testSkillLabel(teste));

/** Ce que nomme un sujet : son Test (`nomDuTeste`), ou le libellé de sa donnée. */
export const nomDuSujet = (s: SujetDuCamp): PlayerText => ('libelle' in s ? s.libelle : nomDuTeste(s.teste));

/** La Difficulté d'un sujet de Test ; rien pour un dé qui n'en est pas un. */
const difficulteDuSujet = (s: SujetDuCamp, cat: Catalogue): string => ('teste' in s ? libelleDeDifficulte(s.difficulte, coeurDeLaPartie(cat)) : '');

/** Le libellé d'un Test résolu sans fenêtre : la Compétence ou la Caractéristique, sa précision, sa Difficulté. */
export function libelleDuSujet(s: SujetDuCamp, cat: Catalogue = catalogueDuProcessus()): string {
  if ('libelle' in s) return s.libelle;
  const sujet = s.precision ? stepPrecision(nomDuTeste(s.teste), libelleDeLaSource(s.precision, cat)) : nomDuTeste(s.teste);
  return t('casc.traceTestLabel', { sujet: deElide(sujet), diff: libelleDeDifficulte(s.difficulte, coeurDeLaPartie(cat)) });
}

/** Ce que la ligne d'un jet dit : son libellé, son issue, si elle nomme le porteur et si elle montre le DR. */
interface GabaritDuJet { label: string; issue: string; nomme: boolean; dr: boolean }

type Jet = Extract<EntreeDuJournal, { sorte: 'jet' }>;
type GabaritDuContexte<C extends ContexteDuJet> = (c: C, e: Jet, cat: Catalogue) => GabaritDuJet;

const GABARIT_DU_CONTEXTE: { [Id in ContexteDuJet['id']]: GabaritDuContexte<ContexteDuJet & { id: Id }> } = {
  calfatage: (_c, e, cat) => ({
    label: t('fleuve.calfatageLabel', { skill: nomDuSujet(e.camp.sujet), diff: difficulteDuSujet(e.camp.sujet, cat) }),
    issue: t(e.reussi ? 'fleuve.voieDEauColmatee' : 'fleuve.calfatageRate'),
    nomme: false, dr: true,
  }),
  renflouage: (c, e, cat) => ({
    label: t('fleuve.renflouageLabel', {
      skill: nomDuSujet(e.camp.sujet),
      diff: difficulteDuSujet(e.camp.sujet, cat),
      enc: c.encombrement ? t('fleuve.malusDEncombrement', { total: -strandingPenalty(c.encombrement.bateau, c.encombrement.cargaison), boat: c.encombrement.bateau, cargo: c.encombrement.cargaison }) : '',
    }),
    issue: t(e.reussi ? 'fleuve.renflouageReussi' : 'fleuve.renflouageRate'),
    nomme: false, dr: true,
  }),
  detection: (_c, e, cat) => {
    const s = e.camp.sujet;
    return {
      label: 'teste' in s
        ? t('fleuve.detectionLabel', { peril: s.precision ? libelleDeLaSource(s.precision, cat) : '', skill: nomDuTeste(s.teste), diff: difficulteDuSujet(s, cat) })
        : s.libelle,
      issue: t(e.reussi ? 'fleuve.detectionReussie' : 'fleuve.detectionRatee'),
      nomme: false, dr: true,
    };
  },
  contreSort: (c, e) => ({
    label: t('contreSort.trace', { name: e.camp.nom ?? '' }),
    issue: e.reussi ? t('contreSort.dissipe') : t('contreSort.insuffisant', { dr: avecSigne(c.net) }),
    nomme: false, dr: true,
  }),
  disponibilite: (c, e) => ({
    label: stepDetail(nomDuSujet(e.camp.sujet), t('mf.traceDeDisponibilite')),
    issue: t('mf.quantiteDisponible', { qty: c.quantite }),
    nomme: false, dr: false,
  }),
  seuil: (c, e, cat) => ({ label: libelleDuSujet(e.camp.sujet, cat), issue: c.verdict, nomme: true, dr: false }),
};

function gabaritDuJet(e: Jet, cat: Catalogue = catalogueDuProcessus()): GabaritDuJet {
  if (!e.contexte) return { label: libelleDuSujet(e.camp.sujet, cat), issue: t(e.reussi ? 'casc.autoRowHit' : 'casc.autoRowMiss'), nomme: true, dr: true };
  const gabarit = GABARIT_DU_CONTEXTE[e.contexte.id] as GabaritDuContexte<ContexteDuJet>;
  return gabarit(e.contexte, e, cat);
}

/** La ligne d'un jet : porteur — libellé : dé/cible, issue (DR). */
export function texteDuJet(e: Jet, cat: Catalogue = catalogueDuProcessus()): string {
  const g = gabaritDuJet(e, cat);
  const nom = g.nomme ? e.camp.nom : null;
  const dr = g.dr && e.camp.dr != null ? drDuCamp(e.camp, e.camp.dr) : null;
  const key = nom
    ? (dr != null ? 'casc.autoRowTrace' : 'casc.rowTraceNoDr')
    : (dr != null ? 'casc.rowTraceAnon' : 'casc.rowTraceAnonNoDr');
  return t(key, {
    ...(nom != null ? { who: nom } : {}),
    label: g.label,
    roll: e.camp.roll,
    target: e.camp.cible,
    issue: g.issue,
    ...(dr != null ? { dr } : {}),
  });
}

/** Ce que nomme un Test dans une phrase brève : sa Compétence ou sa Caractéristique et sa précision, sans Difficulté. */
const sujetEnBref = (s: SujetDuCamp, cat: Catalogue = catalogueDuProcessus()): string =>
  ('libelle' in s ? s.libelle : t('casc.brefTest', { sujet: deElide(s.precision ? stepPrecision(nomDuTeste(s.teste), libelleDeLaSource(s.precision, cat)) : nomDuTeste(s.teste)) }));

/** L'entrée `e` d'un ou de deux dés, réduite à qui teste quoi et à l'issue ; `null` pour toute autre. MyEdO/game#7976 */
export function deEnBref(e: EntreeDuJournal, cat: Catalogue = catalogueDuProcessus()): string | null {
  if (e.sorte === 'opposition') {
    const { attaquant: a, defenseur: d } = e;
    return t('casc.brefOppose', { who: a.nom, label: libelleDuCampOppose(a.sujet, cat), who2: d.nom, label2: libelleDuCampOppose(d.sujet, cat), issue: issueDeLOpposition(e) });
  }
  if (e.sorte !== 'jet') return null;
  const g = gabaritDuJet(e, cat);
  const issue = !e.contexte && e.camp.stupefiant ? libelleDuStupefiant(e.camp.stupefiant) : g.issue;
  const label = sujetEnBref(e.camp.sujet, cat);
  return g.nomme && e.camp.nom ? t('casc.bref', { who: e.camp.nom, label, issue }) : t('casc.brefAnonyme', { label, issue });
}

/** L'issue d'une opposition : son vainqueur, ou l'égalité. LDB 12 l.160 */
const issueDeLOpposition = (e: Extract<EntreeDuJournal, { sorte: 'opposition' }>): string =>
  (e.vainqueur === 'egalite' ? t('casc.opposedTie') : t('casc.opposedPrevails', { nom: e[e.vainqueur].nom }));

/** Le libellé d'un camp d'opposition : son sujet, précisé de la donnée qui le déclenche. */
const libelleDuCampOppose = (s: SujetDuCamp, cat: Catalogue = catalogueDuProcessus()): string =>
  ('teste' in s && s.precision ? stepDetail(nomDuTeste(s.teste), libelleDeLaSource(s.precision, cat)) : nomDuSujet(s));

/** Les deux jets d'une opposition sur une ligne. */
export function texteDeLOpposition(e: Extract<EntreeDuJournal, { sorte: 'opposition' }>, cat: Catalogue = catalogueDuProcessus()): string {
  const { attaquant: a, defenseur: d } = e;
  return t('casc.opposedTrace', {
    who: a.nom, label: libelleDuCampOppose(a.sujet, cat), roll: a.roll, target: a.cible, dr: drDuCamp(a, a.dr),
    who2: d.nom, label2: libelleDuCampOppose(d.sujet, cat), roll2: d.roll, target2: d.cible, dr2: drDuCamp(d, d.dr),
    issue: issueDeLOpposition(e),
  });
}
