/**
 * LES RÉGLAGES d'un hôte (#3009) : les préférences de confort (`noyau/preferences.ts`) et les règles maison
 * (`engine/policy.ts`) en zones, chaque entrée rendue par la forme de son contrôle (`kind`), et le geste qui en règle
 * une, persisté dans le `Stockage` de l'hôte (`hote/preferences.ts`, `hote/reglesMaison.ts`) ; une règle maison se
 * compose aussi dans le catalogue de la partie ouverte.
 */
import {
  humanizeRefus,
  blessuresAuxArmesOffertes,
  coeurDeLaPartie,
  DIFFICULTY_NAMES,
  initialNet,
  OPTIONAL_RULES,
  PREFERENCES,
  preferenceDef,
  regimeDesBlessures,
  regleDuPanneau,
  regleOffertePour,
  reglesMaisonMutables,
  valeurConforme,
  type Catalogue,
  type JeuDuNoyau,
  type Difficulty,
  type OptionalRule,
  type Preference,
  type PrefValue,
  type RuleValue,
} from '../noyau/index';
import { nommerLesRetraits } from './retraits';
import { avecSigne } from '../lib/avecSigne';
import { t, type MsgKey } from '../i18n';
import { garanti } from '../lib/garanti';
import type { Stockage } from '../lib/stockage';
import type { Appel, Bouton, Choix, Curseur } from './elements';
import { reglerUnePreference } from './preferences';
import { ErreurDeGeste } from './partie';
import { prendreLeTemoinDesReglesMaison, reglerUneRegleMaison, remettreUneRegleMaison, type PartieReglee } from './reglesMaison';

/** Une entrée des réglages : une règle maison ou une préférence de confort. */
type Forme = OptionalRule | Preference;

/** Au-delà de ce nombre d'options, un `mode` se choisit en liste plutôt qu'en rangée (`Choix`). */
const OPTIONS_EN_RANGEE = 3;

/** Si l'entrée `f` est un réglage borné à [0, 1], qui se règle en pour cent. */
const enPourcent = (f: Forme): boolean => f.kind === 'param' && f.min === 0 && f.max === 1;

/** Le libellé du choix `o` de l'entrée `f` : celui que sa donnée lui donne (`libelles`), sinon le nom d'une
 *  Difficulté (LDB 12 l.143-151), sinon sa valeur. */
const libelleDuChoix = (f: Forme, o: string): string =>
  f.libelles?.[o] ?? (o in DIFFICULTY_NAMES ? t(`difficulty.${o as Difficulty}`) : o);

/** La valeur `v` de la règle `r` telle qu'elle se lit : signée pour un modificateur, en négatif pour un malus. */
const lecture = (r: OptionalRule, v: number): string =>
  r.kind !== 'param' || r.modificateur === undefined ? String(v) : avecSigne(r.modificateur === 'malus' ? -v : v);

/** Le contrôle de l'entrée `f`, de valeur `valeur`, dont le geste est le verbe `verbe` des réglages. */
function controle(verbe: 'preference' | 'regle', f: Forme, valeur: PrefValue, refus: string | null): Choix | Curseur {
  const id = `${verbe}/${f.id}`;
  const valeurDe = (v: PrefValue, libelle: string): Bouton => ({ type: 'bouton', id: `${id}/${v}`, libelle, jeu: { type: verbe, args: [f.id, v] }, presse: v === valeur, focus: false, detail: null, touche: null, refus });
  switch (f.kind) {
    case 'flag':
      return { type: 'choix', id, ton: 'neutre', libelle: f.label, focus: false, refus, valeurs: [valeurDe(false, t('valeur.non')), valeurDe(true, t('valeur.oui'))] };
    case 'mode':
      return { type: f.options.length > OPTIONS_EN_RANGEE ? 'liste' : 'choix', id, ton: 'neutre', libelle: f.label, focus: false, refus, valeurs: f.options.map((o) => valeurDe(o, libelleDuChoix(f, o))) };
    case 'param':
      return enPourcent(f)
        ? { type: 'curseur', id, ton: 'neutre', libelle: f.label, valeur: Math.round((valeur as number) * 100), min: 0, max: 100, pas: Math.round((f.step ?? 0.01) * 100), verbe: 'pourcent', arguments: [f.id], refus }
        : { type: 'curseur', id, ton: 'neutre', libelle: f.label, valeur: valeur as number, min: f.min, max: f.max, pas: f.step ?? 1, verbe, arguments: [f.id], refus };
  }
}

/** L'action de la règle `r`, quand sa valeur `valeur` l'offre (`action.when`). */
const actionDe = (r: OptionalRule, valeur: RuleValue, refus: string | null, horsPartie: boolean): Bouton | null => (r.action?.when !== valeur ? null
  : { type: 'bouton', id: `action/${r.id}`, libelle: r.action.label, jeu: { suite: [{ type: r.action.run, args: [] }] }, presse: false, focus: false, detail: null, touche: null, refus: refus ?? (horsPartie ? t('ecran.reglages.horsPartie') : null), icone: r.action.icon });

/** Décision commune au registre et aux gestes de réglage et de rétablissement. AA 06 l.556 ; CRB 038 l.96-98 ; #6164 */
function refusDuReglage(r: OptionalRule, cat: Catalogue | null): string | null {
  const coeur = coeurDeLaPartie(cat);
  if (!regleOffertePour(r, coeur)) return t('houseRules.refus.horsCoeur', { id: r.id, coeur });
  if (!cat) return null;
  if (r.offreBlessures === 'supplement' && !blessuresAuxArmesOffertes(cat)) return t('houseRules.refus.sansAuxArmes');
  if (r.offreBlessures === 'crb' && regimeDesBlessures(cat).regime !== 'crb') return t('houseRules.refus.sansBlessuresCrb');
  return null;
}

/** AA 06 l.556 ; AA 07 l.65-67 ; CRB 038 l.45+92-98 ; CRB 116 l.7 ; #6164 */
function reglesOffertes(cat: Catalogue | null): OptionalRule[] {
  const offertes = OPTIONAL_RULES.filter((r) => refusDuReglage(r, cat) === null);
  return cat ? offertes.map((r) => regleDuPanneau(r, cat)) : offertes;
}

/** Les règles de la partie `etat`, sinon de l'hôte (`regles`) : celles qu'elle offre, les valeurs qui remplacent leur défaut, ce qui les
 *  ferme, et ce que le registre en a retiré, dit une fois. */
function lireLesRegles(stockage: Stockage | null, regles: Readonly<Record<string, RuleValue>>, etat: Pick<JeuDuNoyau, 'battle' | 'net' | 'catalogue'> | null) {
  const verrou = reglesMaisonMutables(etat ?? { battle: null, net: initialNet() });
  const retraits = prendreLeTemoinDesReglesMaison(stockage);
  return {
    surcharges: etat?.catalogue.composition.regles ?? regles, refus: verrou.mutable ? null : humanizeRefus(verrou.reason, etat?.catalogue),
    offertes: reglesOffertes(etat?.catalogue ?? null), retraits: retraits && t('houseRules.retirees', { liste: nommerLesRetraits(retraits) }),
  };
}

/** Une règle de la partie telle que les options d'une partie en scène la montrent : son `aide` entière, sa valeur à lire quand elle
 *  est un nombre, si elle est maison, si le joueur l'a `changee`, sa valeur de `depart` au jeu ouvert, `duLivre` ou non, et le geste qui l'y remet. MyEdO/game#7875 */
export interface RegleEnScene {
  id: string; nom: string; aide: string | null; maison: boolean; changee: boolean; controle: Choix | Curseur; lecture: string | null;
  depart: { lecture: string; duLivre: boolean; remettre: Appel }; action: Bouton | null;
}
/** Une préférence de confort : son contrôle, ce qu'elle fait à sa valeur tenue, et ce qu'elle ferait aux `autres`. */
export interface PreferenceEnScene { controle: Choix | Curseur; aide: string | null; autres: readonly string[] }

/** Les réglages d'une partie en scène : ses préférences par volet, celles à garder sous la main, ses règles par famille, ce qui les ferme
 *  et ce que le registre en a retiré. */
export interface ReglagesEnScene {
  volets: Record<Preference['volet'], PreferenceEnScene[]>; aPortee: { nom: string; controle: Choix | Curseur }[];
  familles: { nom: string; regles: RegleEnScene[] }[]; verrou: string | null; retraits: string | null;
}

/** Ce qui se règle le plus en jouant. */
const A_PORTEE: readonly (readonly [Preference['id'], MsgKey])[] = [
  ['volume-musique', 'ecran.reglages.musique'], ['volume-effets', 'ecran.reglages.effets'], ['volume-ambiance', 'ecran.reglages.ambiances'], ['combat-cadence', 'ecran.reglages.cadence'],
];

function preferenceEnScene(p: Preference): PreferenceEnScene {
  const aide = p.aides?.[String(p.get())] ?? p.hint ?? null;
  return { controle: controle('preference', p, p.get(), null), aide, autres: Object.values(p.aides ?? {}).filter((x) => x !== aide) };
}

/** Les réglages en scène sur `stockage`, aux règles de la partie `etat`, sinon à celles de l'hôte `regles`,
 *  dont le départ est celui du jeu, `duJeu`, sinon le livre. */
export function reglagesEnScene(stockage: Stockage | null, regles: Readonly<Record<string, RuleValue>>, etat: Parameters<typeof lireLesRegles>[2], duJeu: Readonly<Record<string, RuleValue>>): ReglagesEnScene {
  const { surcharges, refus, offertes, retraits } = lireLesRegles(stockage, regles, etat);
  const deVolet = (volet: Preference['volet']) => PREFERENCES.filter((p) => p.volet === volet).map(preferenceEnScene);
  return {
    volets: { son: deVolet('son'), jeu: deVolet('jeu') }, aPortee: A_PORTEE.map(([id, nom]) => ({ nom: t(nom), controle: preferenceEnScene(preferenceDef(id)!).controle })),
    familles: [...new Set(offertes.map((r) => r.group))].map((nom) => ({ nom, regles: offertes.filter((r) => r.group === nom).map((r): RegleEnScene => {
      const depart = duJeu[r.id] ?? r.default, valeur = surcharges[r.id] ?? depart;
      const lire = (v: RuleValue): string => (r.kind === 'param' ? lecture(r, v as number).replace('.', ',') : r.kind === 'flag' ? t(v ? 'valeur.oui' : 'valeur.non') : libelleDuChoix(r, String(v)));
      return {
        id: r.id, nom: r.label, aide: r.hint ?? null, maison: r.maison !== undefined, changee: valeur !== depart, controle: controle('regle', r, valeur, refus),
        lecture: r.kind === 'param' ? lire(valeur) : null, depart: { lecture: lire(depart), duLivre: depart === r.default, remettre: r.id in duJeu ? { type: 'regle', args: [r.id, depart] } : { type: 'retablir', args: [r.id] } }, action: actionDe(r, valeur, refus, etat === null),
      };
    }) })),
    verrou: refus, retraits,
  };
}

/** Joue le geste des réglages `geste` sur `stockage` et le persiste ; `partie` : la partie ouverte, `null` sans partie.
 *  Rend les règles maison de l'hôte après le geste, d'après ses règles `regles`, une règle maison réglée se composant
 *  aussi dans le catalogue de `partie` (`hote/reglesMaison.ts`), et `reprise`, le résultat de la reprise de la cadence
 *  de `partie` quand le geste change la cadence de combat (`reprendreLaCadence`), que l'hôte remet à son
 *  `apresLAppel` comme celui de tout appel, `null` sinon. Lève l'erreur de validation d'un geste, d'un id ou
 *  d'une valeur que la table ou le registre refuse, d'une règle que le cœur de `partie` n'offre pas
 *  (`regleOffertePour`), et l'erreur de règle du verrou du noyau (`reglesMaisonMutables` : un combat en cours, un
 *  invité). */
export function jouerUnReglage<R>(
  stockage: Stockage | null,
  regles: Readonly<Record<string, RuleValue>>,
  geste: { type: unknown; args: unknown },
  partie: (PartieReglee & { reprendreLaCadence: () => R }) | null,
): { regles: Readonly<Record<string, RuleValue>>; reprise: R | null } {
  const args = Array.isArray(geste.args) ? geste.args : [];
  const [id, valeur] = args;
  const refuser = (categorie: 'validation' | 'regle', raison: string): never => {
    throw new ErreurDeGeste(categorie, categorie === 'validation' ? `reglages : ${raison}` : raison);
  };
  if (typeof id !== 'string') return refuser('validation', 'args, l’id du réglage d’abord');
  if (geste.type === 'preference' || geste.type === 'pourcent') {
    const def = preferenceDef(id);
    if (args.length !== 2 || !def || (geste.type === 'pourcent' && !enPourcent(def))) return refuser('validation', t('ecran.reglages.inconnu', { id }));
    const conforme = geste.type !== 'pourcent' ? valeur : typeof valeur === 'number' ? valeur / 100 : undefined;
    const lireCadence = preferenceDef('combat-cadence')!.get;
    const cadenceAvant = lireCadence();
    if (!reglerUnePreference(stockage, id, conforme)) return refuser('validation', t('ecran.reglages.nonConforme', { valeur: JSON.stringify(valeur), id }));
    return { regles, reprise: partie && cadenceAvant !== lireCadence() ? partie.reprendreLaCadence() : null };
  }
  if (geste.type !== 'regle' && geste.type !== 'retablir') return refuser('validation', 'type, `preference`, `pourcent`, `regle` ou `retablir`');
  const regle = OPTIONAL_RULES.find((r) => r.id === id);
  if (!regle || args.length !== (geste.type === 'regle' ? 2 : 1)) return refuser('validation', t('refus.regleOptionnelleInconnue', { id }));
  const refus = refusDuReglage(regle, partie?.etat().catalogue ?? null);
  if (refus !== null) return refuser('validation', refus);
  const conforme = valeurConforme(regle, valeur);
  if (geste.type === 'regle' && !conforme) return refuser('validation', t('refus.valeurNonConforme', { valeur: JSON.stringify(valeur), id: regle.id }));
  const verrou = reglesMaisonMutables(partie?.etat() ?? { battle: null, net: initialNet() });
  if (!verrou.mutable) return refuser('regle', humanizeRefus(verrou.reason, partie?.etat().catalogue));
  const reglees = geste.type === 'retablir'
    ? remettreUneRegleMaison(stockage, regles, partie, regle.id)
    : reglerUneRegleMaison(stockage, regles, partie, regle.id, valeur as RuleValue);
  return { regles: garanti(reglees, regle.id, 'règles réglées'), reprise: null };
}
