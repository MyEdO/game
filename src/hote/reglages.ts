/**
 * LES RÉGLAGES d'un hôte (#3009) : les préférences de confort (`noyau/preferences.ts`) et les règles maison
 * (`engine/policy.ts`) et les livres au choix (`noyau/livresAuChoix.ts`) en zones, chaque entrée rendue par la forme de son contrôle (`kind`), et le geste qui en règle
 * une, persisté dans le `Stockage` de l'hôte (`hote/preferences.ts`, `hote/reglesMaison.ts`) ; une règle maison se
 * compose aussi dans le catalogue de la partie ouverte.
 */
import {
  humanizeRefus,
  blessuresAuxArmesOffertes,
  coeurDeLaPartie,
  DIFFICULTY_NAMES,
  livresAuChoix,
  OPTIONAL_RULES,
  PREFERENCES,
  preferenceDef,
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
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import type { Stockage } from '../lib/stockage';
import type { Appel, Bouton, Choix, Curseur } from './elements';
import { reglerUnePreference } from './preferences';
import { ErreurDeGeste } from './partie';
import { defautDeLaRegle, livreEcarte } from '../data/schemas/catalogue/catalogue';
import { enListe } from '../lib/enListe';
import {
  catalogueDUneNeuve,
  prendreLeTemoinDesReglesMaison,
  reglerUneRegleDeLaPartie,
  reglerUneRegleDuJeu,
  reglerUnLivreDeLaPartie,
  reglerUnLivreDuJeu,
  type JeuQuiSeRegle,
  type PartieReglee,
} from './reglesMaison';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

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

/** Le choix entre non et oui `id`, qui vaut `valeur` et que `regler` change. */
const ouiOuNon = (id: string, libelle: string, valeur: boolean, regler: (v: boolean) => Appel, refus: string | null): Choix => ({
  type: 'choix', id, ton: 'neutre', libelle, focus: false, refus, bascule: `${id}/true`,
  valeurs: [false, true].map((v) => ({ type: 'bouton', id: `${id}/${v}`, libelle: dit(v), jeu: regler(v), presse: v === valeur, focus: false, detail: null, touche: null, refus })),
});
const dit = (v: boolean): string => t(v ? 'valeur.oui' : 'valeur.non');

/** Le contrôle de l'entrée `f`, de valeur `valeur`, dont le geste est le verbe `verbe` des réglages. */
function controle(verbe: 'preference' | 'regle', f: Forme, valeur: PrefValue, refus: string | null): Choix | Curseur {
  const id = `${verbe}/${f.id}`;
  const valeurDe = (v: PrefValue, libelle: string): Bouton => ({ type: 'bouton', id: `${id}/${v}`, libelle, jeu: { type: verbe, args: [f.id, v] }, presse: v === valeur, focus: false, detail: null, touche: null, refus });
  switch (f.kind) {
    case 'flag':
      return ouiOuNon(id, f.label, valeur as boolean, (v) => ({ type: verbe, args: [f.id, v] }), refus);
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

/** Décision commune au registre et aux gestes de réglage et de rétablissement ; la règle d'un livre écarté ne s'offre que réglée à autre
 *  chose que son défaut (`defautDeLaRegle`). AA 41 l.5 ; CRB 038 l.96-98 ; #6164 ; #4919 */
function refusDuReglage(r: OptionalRule, cat: Catalogue): string | null {
  const coeur = coeurDeLaPartie(cat);
  if (!regleOffertePour(r, coeur)) return t('houseRules.refus.horsCoeur', { id: r.id, coeur });
  if (livreEcarte(r.source?.book, cat) && (cat.composition.regles[r.id] ?? defautDeLaRegle(r, cat)) === defautDeLaRegle(r, cat)) return t('houseRules.refus.livreEcarte', { id: r.id });
  if (r.offreBlessures === 'supplement' && !blessuresAuxArmesOffertes(cat)) return t('houseRules.refus.sansAuxArmes');
  return null;
}

/** AA 41 l.5 ; CRB 038 l.45 ; CRB 116 l.7 ; #6164 */
const reglesOffertes = (cat: Catalogue): OptionalRule[] =>
  OPTIONAL_RULES.filter((r) => refusDuReglage(r, cat) === null).map((r) => regleDuPanneau(r, cat));

/** Ce que les réglages lisent de la partie ouverte. */
type EtatRegle = Pick<JeuDuNoyau, 'battle' | 'net' | 'catalogue'>;

/** Les règles de la partie `etat`, sinon d'une partie neuve du jeu `jeu` : celles qu'elle offre, aucune sans partie ni jeu, les valeurs
 *  qui remplacent leur défaut, les livres au choix, écartés ou non, ce qui les ferme, et ce que le registre en a retiré, dit une fois. */
function lireLesRegles(stockage: Stockage | null, jeu: JeuQuiSeRegle | null, etat: EtatRegle | null, socle: Catalogue = catalogueDuProcessus()) {
  const cat = etat?.catalogue ?? (jeu && catalogueDUneNeuve(stockage, jeu, socle));
  const verrou = etat && reglesMaisonMutables(etat);
  const retraits = jeu && prendreLeTemoinDesReglesMaison(stockage, jeu);
  return {
    surcharges: cat?.composition.regles ?? {}, refus: !verrou || verrou.mutable ? null : humanizeRefus(verrou.reason, etat.catalogue),
    offertes: cat ? reglesOffertes(cat) : [], livres: cat ? livresAuChoix(cat).map((l) => ({ ...l, propose: !livreEcarte(l.livre.id, cat) })) : [], retraits: retraits && t('houseRules.retirees', { liste: nommerLesRetraits(retraits) }),
  };
}

/** Une règle de la partie telle que les options d'une partie en scène la montrent : son `aide` entière, sa valeur à lire quand elle
 *  est un nombre, si elle est maison (`null` : un livre, pas une règle), si le joueur l'a `changee`, sa valeur de `depart` au jeu ouvert, `duLivre` ou non, et le geste qui l'y remet. MyEdO/game#7875 */
export interface RegleEnScene {
  id: string; nom: string; aide: string | null; maison: boolean | null; changee: boolean; controle: Choix | Curseur; lecture: string | null;
  depart: { lecture: string; duLivre: boolean; remettre: Appel }; action: Bouton | null;
}
/** Une préférence de confort : son contrôle, ce qu'elle fait à sa valeur tenue, et ce qu'elle ferait aux `autres`. */
export interface PreferenceEnScene { controle: Choix | Curseur; aide: string | null; autres: readonly string[] }

/** Les réglages d'une partie en scène : ses préférences par volet, celles à garder sous la main, ses règles par famille, les livres au choix la dernière, ce qui les ferme
 *  et ce que le registre en a retiré. */
export interface ReglagesEnScene {
  volets: Record<Preference['volet'], PreferenceEnScene[]>;
  familles: { nom: string; regles: RegleEnScene[] }[]; verrou: string | null; retraits: string | null;
}

function preferenceEnScene(p: Preference): PreferenceEnScene {
  const aide = p.aides?.[String(p.get())] ?? p.hint ?? null;
  return { controle: controle('preference', p, p.get(), null), aide, autres: Object.values(p.aides ?? {}).filter((x) => x !== aide) };
}

/** Le livre au choix `l` tel que les options le montrent : ce qu'il apporte, et s'il se propose ; `duJeu` : les livres que le jeu écarte de
 *  lui-même, son départ. #4919 */
function livreEnScene({ livre, apports, propose }: ReturnType<typeof lireLesRegles>['livres'][number], duJeu: readonly string[], refus: string | null): RegleEnScene {
  const depart = !duJeu.includes(livre.id), id = `livre/${livre.id}`;
  const regler = (v: boolean): Appel => ({ type: 'livre', args: [livre.id, v] });
  return {
    id, nom: livre.label, maison: null, changee: propose !== depart, lecture: null, action: null,
    aide: t('houseRules.livre.aide', { liste: enListe(apports.map(({ quoi, n }) => t(`houseRules.livre.${quoi}`, { n }))) }),
    controle: ouiOuNon(id, livre.label, propose, regler, refus),
    depart: { lecture: dit(depart), duLivre: false, remettre: regler(depart) },
  };
}

/** Les réglages en scène sur `stockage`, aux règles de la partie `etat`, sinon à celles d'une partie neuve du jeu `jeu`,
 *  dont le départ est celui du jeu, `duJeu`, sinon le livre. */
export function reglagesEnScene(stockage: Stockage | null, jeu: JeuQuiSeRegle | null, etat: EtatRegle | null, duJeu: Readonly<Record<string, RuleValue>> = jeu?.composition.regles ?? {}, cat: Catalogue = catalogueDuProcessus()): ReglagesEnScene {
  const { surcharges, refus, offertes, livres, retraits } = lireLesRegles(stockage, jeu, etat, cat);
  const deVolet = (volet: Preference['volet']) => PREFERENCES.filter((p) => p.volet === volet).map(preferenceEnScene);
  return {
    volets: { son: deVolet('son'), jeu: deVolet('jeu') },
    familles: [...[...new Set(offertes.map((r) => r.group))].map((nom) => ({ nom, regles: offertes.filter((r) => r.group === nom).map((r): RegleEnScene => {
      const depart = duJeu[r.id] ?? r.default, valeur = surcharges[r.id] ?? depart;
      const lire = (v: RuleValue): string => (r.kind === 'param' ? lecture(r, v as number).replace('.', ',') : r.kind === 'flag' ? t(v ? 'valeur.oui' : 'valeur.non') : libelleDuChoix(r, String(v)));
      return {
        id: r.id, nom: r.label, aide: r.hint ?? null, maison: r.maison !== undefined, changee: valeur !== depart, controle: controle('regle', r, valeur, refus),
        lecture: r.kind === 'param' ? lire(valeur) : null, depart: { lecture: lire(depart), duLivre: depart === r.default, remettre: r.id in duJeu ? { type: 'regle', args: [r.id, depart] } : { type: 'retablir', args: [r.id] } }, action: actionDe(r, valeur, refus, etat === null),
      };
    }) })), ...(livres.length ? [{ nom: t('houseRules.livres'), regles: livres.map((l) => livreEnScene(l, jeu?.composition.livresEcartes ?? [], refus)) }] : [])],
    verrou: refus, retraits,
  };
}

/** Joue le geste des réglages `geste` ; `partie` : la partie ouverte, `null` sans partie. Une préférence se persiste à
 *  `stockage` ; une règle maison se compose dans le catalogue de `partie`, sinon se règle pour les parties neuves du jeu
 *  `jeu` (`hote/reglesMaison.ts`). Rend le résultat de la reprise de la cadence de `partie` quand le geste change la
 *  cadence de combat (`reprendreLaCadence`), que l'hôte remet à son `apresLAppel` comme celui de tout appel, `null`
 *  sinon. Lève l'erreur de validation d'un geste, d'un id ou d'une valeur que la table ou le registre refuse, d'une
 *  règle que son cœur n'offre pas (`regleOffertePour`) ou réglée sans partie ni jeu, et l'erreur de règle du verrou du
 *  noyau (`reglesMaisonMutables` : un combat en cours, un invité). */
export function jouerUnReglage<R>(
  stockage: Stockage | null,
  jeu: JeuQuiSeRegle | null,
  geste: { type: unknown; args: unknown },
  partie: (PartieReglee & { reprendreLaCadence: () => R }) | null,
  socle: Catalogue = catalogueDuProcessus(),
): R | null {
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
    return partie && cadenceAvant !== lireCadence() ? partie.reprendreLaCadence() : null;
  }
  if (geste.type === 'livre') {
    const [book, propose] = args, cat = partie?.etat().catalogue ?? (jeu && catalogueDUneNeuve(stockage, jeu, socle));
    if (!cat || args.length !== 2 || typeof propose !== 'boolean' || !livresAuChoix(cat).some((l) => l.livre.id === book)) return refuser('validation', t('ecran.reglages.inconnu', { id }));
    if (!partie) reglerUnLivreDuJeu(stockage, garanti(jeu, id, 'jeu réglé'), id, propose, socle);
    else {
      const verrou = reglerUnLivreDeLaPartie(partie, id, propose);
      if (verrou) return refuser('regle', humanizeRefus(verrou, cat));
    }
    return null;
  }
  if (geste.type !== 'regle' && geste.type !== 'retablir') return refuser('validation', 'type, `preference`, `pourcent`, `regle`, `retablir` ou `livre`');
  const regle = OPTIONAL_RULES.find((r) => r.id === id);
  if (!regle || args.length !== (geste.type === 'regle' ? 2 : 1)) return refuser('validation', t('refus.regleOptionnelleInconnue', { id }));
  const cat = partie?.etat().catalogue ?? (jeu && catalogueDUneNeuve(stockage, jeu, socle));
  if (!cat) return refuser('validation', 'une règle maison se règle dans une partie, ou pour un jeu');
  const refus = refusDuReglage(regle, cat);
  if (refus !== null) return refuser('validation', refus);
  const conforme = valeurConforme(regle, valeur);
  if (geste.type === 'regle' && !conforme) return refuser('validation', t('refus.valeurNonConforme', { valeur: JSON.stringify(valeur), id: regle.id }));
  const reglee = geste.type === 'regle' ? (valeur as RuleValue) : undefined;
  if (partie) {
    const verrou = reglerUneRegleDeLaPartie(partie, regle.id, reglee);
    if (verrou) return refuser('regle', humanizeRefus(verrou, cat));
  } else reglerUneRegleDuJeu(stockage, garanti(jeu, regle.id, 'jeu réglé'), regle.id, reglee, socle);
  return null;
}
