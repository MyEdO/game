/** Les durées et les portées du Codex en mots. */
import type { Formula, ResolveWindow } from '../../../engine/ops/formules';
import type { Catalogue } from '../../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import { type MsgKey, deElide, t } from '../../../i18n';
import { humanizeFormula, humanizeQuantite, plural } from './nombres';
import { type EnvironnementDeScene, contexteDeTestSchema, environnementDeSceneSchema } from '../../../data/schemas/grammaire/valeurs/enums';
import { matiereDObjetSchema } from '../../../data/schemas/grammaire/valeurs/armure';
import { libelleDeValeur } from '../../../data/schemas/grammaire/meta';
import type { GameOp } from '../../../data/schemas/grammaire/mecanique/typesDesOps';
import { refLabel } from '../../../data/schemas/catalogue/libelles';
import { CHAR_LABELS } from '../../../engine/types';
import { humanizeCondition } from './conditions';
import { type EnversDuPassifDArme, cibleSelonLePorteurSchema, usageDeTestModSchema } from '../../../data/schemas/grammaire/mecanique/valeursDOp';
import { ARG_TEMPLATE } from '../../../engine/indiceDeLInstance';
import { formatDiseaseTime } from '../../../engine/disease';
import { sourceNommee, stateItal } from './noms';

/** DURÉE PROPRE d'une op à trois échelles exclusives (`condition`, `charMod` — `durationFromOp`,
 *  engine/ops) : « 3 heures », « 1 minute », « 2 Rounds » ; `undefined` sans durée propre (celle du
 *  contexte). SOURCE UNIQUE de la pastille (`opRows`) et du résumé d'atelier (`opSummary`). */
export function dureePropre(o: { durationRounds?: Formula; durationMinutes?: Formula; durationHours?: Formula; durationDays?: Formula; jusquALAube?: true }, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  if (o.jusquALAube) return t('codex.jusquALAube');
  const echelle = (f: Formula | undefined, un: MsgKey, plusieurs: MsgKey) => (f != null ? `${humanizeFormula(f, cat)} ${plural(f, t(un), t(plusieurs))}` : undefined);
  return echelle(o.durationRounds, 'codex.unite.round', 'codex.unite.rounds') ?? echelle(o.durationMinutes, 'codex.unite.minute', 'codex.unite.minutes') ?? echelle(o.durationHours, 'codex.unite.heure', 'codex.unite.heures') ?? echelle(o.durationDays, 'codex.unite.jour', 'codex.unite.jours');
}

/** PLANCHER d'un `charMod` (EDO 11 l.190) : « min 10 », `undefined` sans plancher. SOURCE UNIQUE de la
 *  pastille (`opRows`) et du résumé d'atelier (`opSummary`). */
export const plancher = (o: { min?: number }): string | undefined => (o.min != null ? t('codex.plancher', { min: o.min }) : undefined);

/** Libellé du plafond de la valeur obtenue ; undefined sans plafond. VDM 11 l.418 */
export const plafond = (o: { max?: number }): string | undefined => (o.max != null ? t('codex.plafond', { max: o.max }) : undefined);

/** L'échéance d'un effet qui dure `n` Pénitences encore. LDB 40 l.78, l.82-83 */
export const jusquAuxPenitences = (n: number): string => t(n > 1 ? 'codex.jusquAuxPenitences' : 'codex.jusquALaPenitence', { n });

/** Fragment « pendant <durée propre> » d'une op qui en porte une (`dureePropre`), ou l'échéance de ses Pénitences. */
export const pendant = (o: Parameters<typeof dureePropre>[0] & { penitences?: number }, cat: Catalogue): string => {
  if (o.penitences != null) return ` ${jusquAuxPenitences(o.penitences)}`;
  const duree = dureePropre(o, cat);
  return duree ? ` ${o.jusquALAube ? duree : t('codex.pendant', { duree })}` : '';
};

/** Fragment de l'échéance qu'une op déclare en donnée : la fin du prochain Tour de son auteur, sinon sa durée propre. */
export const echeance = (o: { durationRounds?: Formula; durationMinutes?: Formula; durationHours?: Formula; penitences?: number; jusquALaFinDuProchainTour?: true }, cat: Catalogue): string =>
  (o.jusquALaFinDuProchainTour ? ` ${t('codex.op.auProchainTour')}` : pendant(o, cat));

/** Les environnements qui bornent l'op `o`, à la suite de sa phrase. */
export const milieuDit = (o: { environments?: readonly EnvironnementDeScene[] }): string =>
  (o.environments ? t('codex.op.enMilieu', { milieux: o.environments.map((e) => libelleDeValeur(environnementDeSceneSchema, e)).join(', ') }) : '');

/** Les Tests que vise un passif `issueDuTest` ou `deuxJets`, à la suite de sa phrase ; `attaque` : l'attaque qui le borne. */
export const porteeDuPassif = (o: Pick<Extract<GameOp, { op: 'deuxJets' }>, 'skills' | 'characteristic' | 'contexte' | 'when'>, attaque: readonly string[], cat: Catalogue): string => {
  const noms = [...(o.skills ?? []).map((r) => deElide(refLabel('skills', r, undefined, cat))), ...(o.characteristic ? [deElide(CHAR_LABELS[o.characteristic])] : [])];
  return t('codex.op.porteeDuTest', {
    noms: noms.map((nom) => ` ${nom}`).join(t('codex.ou')), contexte: [...(o.contexte ? [libelleDeValeur(contexteDeTestSchema, o.contexte)] : []), ...attaque].map((x) => ` ${x}`).join(''),
  }) + (o.when ? t('codex.op.modificateurDeTest.condition', { condition: humanizeCondition(o.when, [], false, cat) }) : '');
};

/** L'usage unique du modificateur `o`, à la suite de sa phrase. */
export const usageDit = (o: { usage?: 'prochain' | 'auChoix' }): string => (o.usage ? `, ${libelleDeValeur(usageDeTestModSchema, o.usage)}` : '');

/** Libellé de la fenêtre de Détermination déclarée. LDB 17 l.61 */
export function humanizeResolveWindow(w: ResolveWindow | undefined, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  if (w === undefined) return undefined;
  if (w === 'none') return t('codex.fenetre.none');
  if (w.echelle === 'rounds') {
    return w.left === 1
      ? t('codex.fenetre.finDuRound')
      : t('codex.fenetre.suspend', { valeur: humanizeFormula(w.left, cat), unite: plural(w.left, t('codex.unite.round'), t('codex.unite.rounds')) });
  }
  const { valeur, note } = humanizeQuantite(w.minutes, cat);
  return `${t('codex.fenetre.suspend', { valeur, unite: plural(w.minutes, t('codex.unite.minute'), t('codex.unite.minutes')) })}${note}`;
}

/** La cible qu'exige un passif d'arme, vide pour toute cible (`viseParLePassif`). */
export function enversLisible(envers: EnversDuPassifDArme | undefined, cat: Catalogue): string {
  if (envers === undefined) return '';
  return t('codex.op.contre', { cible: typeof envers === 'string' ? libelleDeValeur(cibleSelonLePorteurSchema, envers)
    : envers.id === ARG_TEMPLATE ? t('codex.op.contre.visee') : t('codex.op.contre.groupe', { groupe: refLabel('groups', envers, undefined, cat) }) });
}

/** Les temps que dit une op `contractDisease` : ce dont elle prolonge la maladie, ou l'incubation et la Durée qu'elle lui
 *  donne ; vide quand ce sont ceux de la maladie. LDB 20 l.27, l.200 */
export function tempsDeLaMaladieDite({ contraction, incubation, duration }: Extract<GameOp, { op: 'contractDisease' }>): string {
  if (contraction === false) return duration ? formatDiseaseTime(duration) : '';
  return [
    ...(incubation ? [incubation === 'instant' ? t('dz.incubationInstantanee') : t('dz.incubationDe', { n: formatDiseaseTime(incubation) })] : []),
    ...(duration ? [t('dz.dureeDe', { n: formatDiseaseTime(duration) })] : []),
  ].join(', ');
}

/** Ce contre quoi joue une atténuation, entre parenthèses ; vide sans portée. */
export function porteeDeLAttenuation(contre: Extract<GameOp, { op: 'mitigateIncoming'; mode: 'degats' }>['contre'], cat: Catalogue): string {
  if (!contre) return '';
  const types = (ids: readonly string[]) => ids.map((id) => refLabel('damageTypes', { id }, undefined, cat)).join(', ');
  return t('codex.op.attenuationSubie.contre', { quoi: [
    ...(contre.types ? [types(contre.types)] : []),
    ...(contre.saufTypes ? [t('codex.op.attenuationSubie.sauf', { types: types(contre.saufTypes) })] : []),
    ...(contre.magique === undefined ? [] : [t(contre.magique ? 'codex.op.attenuationSubie.magiques' : 'codex.op.attenuationSubie.nonMagiques')]),
    ...(contre.provenance ? [t(`codex.op.attenuationSubie.${contre.provenance}`)] : []),
    ...(contre.matiere ? [t('codex.op.attenuationSubie.matiere', { matiere: libelleDeValeur(matiereDObjetSchema, contre.matiere) })] : []),
    ...(contre.etat ? [t('codex.op.etat', { etat: stateItal(contre.etat.id, cat) })] : []),
  ].join(' ; ') });
}

/** Les Classes visées par une op d'intermède, ou toutes. */
export const classesVisees = (classes: readonly string[] | undefined, cat: Catalogue): string =>
  (classes ? classes.map((id) => refLabel('classes', { id }, undefined, cat)).join(', ') : t('codex.op.toutesLesClasses'));

/** Les Activités qu'une op d'intermède vise, nommées. */
export const activitesVisees = (ids: readonly string[], cat: Catalogue): string => ids.map((id) => refLabel('activities', { id }, undefined, cat)).join(', ');

/** La cible contre qui vaut l'op `o`, désignée ou à désigner. */
export const contreLaCible = (o: { aDesigner?: true; target?: { nom: string } }): string =>
  (o.target ? t('codex.op.contreLaCible', { cible: o.target.nom }) : o.aDesigner ? t('codex.op.contreLaCible.aDesigner') : '');
/** Le suffixe d'une op jouée au début de la prochaine aventure. */
export const auDebutDeLAventure = (o: { pourLaProchaineAventure?: string }): string => (o.pourLaProchaineAventure ? t('codex.op.auDebutDeLAventure') : '');

/** La portée d'une op d'intermède : tout le groupe, en suffixe ; vide pour le seul héros visé. */
export const porteeDIntermede = (o: { groupe?: true; parLEntreprise?: true; investisseurs?: true; sourceVisee?: 'laPlusPrise' | { id: string }; pourLaProchaineAventure?: string }, cat: Catalogue = catalogueDuProcessus()): string => [
  o.groupe ? t('codex.op.toutLeGroupe') : '',
  !o.parLEntreprise ? ''
    : o.sourceVisee === 'laPlusPrise' ? t('codex.op.parLaSourceLaPlusPrise')
      : o.sourceVisee ? t('codex.op.parLaSource', { source: sourceNommee(o.sourceVisee.id, cat) }) : t('codex.op.parLEntreprise'),
  o.investisseurs ? t('codex.op.investisseurs') : '',
  o.pourLaProchaineAventure === 'jusquALaFin' ? t('codex.op.jusquALaFinDeLAventure') : '',
].join('');
