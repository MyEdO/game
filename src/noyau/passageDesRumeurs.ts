/**
 * LE PASSAGE DES RUMEURS (MyEdO/game#7128) : d'une compagnie à une autre qui se tient au même lieu et lui parle
 * (`seParlent`). Entre gens d'une même faction ou d'un même service, une rumeur se donne ; à d'autres qui sauraient s'en
 * servir, elle se vend, ou se doit d'une Faveur (`prixDeLaRumeur`). À la clôture du tour, celles des compagnies de l'IA
 * passent d'elles-mêmes (`passerLesRumeurs`) ; le groupe achète et cède les siennes à l'écran du lieu (`gestesDeRumeur`).
 * LRC 036 l.75 ; Middenheim 10 l.61 ; DSLF 045 l.21-25 ; DSLF 066 l.13 ; LDB 23 l.137-149
 */
import { regleActive } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { catalogueDu } from '../engine/catalogueDu';
import { dayIndex } from '../engine/clock';
import type { ContreUneRumeur } from '../engine/journal';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { fromBrass } from '../engine/money';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import type { IdDeLieu } from '../lib/idDeLieu';
import { cotisationDeLaCompagnie, creditBourse, payFromGroup, refusDuMontant } from './bourseFlow';
import { compagnieParId, detachesDeLaCompagnie, employeurDuGroupe, enLice, membresDebout } from './compagnies';
import type { IdDeCompagnie, IdDeHeros, IdDeRumeurACeder } from './designations';
import type { Compagnie, Jeu } from './etat';
import { grantFavor } from './favorFlow';
import type { Get, Set } from './flowTypes';
import { griefsDuMonde } from './griefs';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { aCours, avecLaRumeur, cleDeLaRumeur, memeSujet, rumeursDe, type RumeurQuiVoyage } from './rumeurs';
import { faitNouvelle, gardesSues, lieuxConnus, observatrice } from './renseignement';
import { journaliserLaRumeur, pisteDeLaRumeur } from './rumeursFlow';
import { estTenueParUnSiege } from './sieges';
import { siteAFouiller } from './sites';
import { seParlent } from './tourDeCampagne/croisements';
import { placeById } from './worldMap';

type EtatDuPassage = Jeu & Partial<CatalogueDeLaPartie>;

/** Les rumeurs que la compagnie `de` a à dire, chacune telle que `vers` la garderait au lieu `lieu` : celle d'un site vu de
 *  ses yeux est du jour et de ce lieu, celle d'une garnison comptée garde son jour ; aucune qui n'aurait plus cours chez `vers` (`aCours`). PUR. */
const aDire = (s: Jeu, de: IdDeCompagnie, vers: IdDeCompagnie, lieu: IdDeLieu): RumeurQuiVoyage[] => rumeursDe(s, de).flatMap((r): RumeurQuiVoyage[] => {
  if (r.genre === 'prix') return [];
  const { vue, ...dite } = r.genre === 'detenteur' ? { ...r, vue: undefined } : r;
  const passee = { ...dite, porteur: vers, ...(vue && r.genre === 'site' ? { neeA: lieu, jour: dayIndex(s.gameTime) } : {}) } as RumeurQuiVoyage;
  return aCours(s, passee) ? [passee] : [];
});

/** Reste-t-il quelque chose à trouver au site du lieu `lieu` (`siteAFouiller`) ? PUR. */
const resteAFouiller = (s: Jeu, lieu: IdDeLieu): boolean => {
  const place = s.worldMap && placeById(s.worldMap, lieu);
  return !!place && siteAFouiller(s, place);
};

/** La compagnie `r.porteur` sait-elle déjà ce que dit la rumeur `r` : un site dans son brouillard, un objet qu'elle tient ou
 *  dont elle est dite tenir, ou une rumeur du même sujet (`memeSujet`) ; d'une garnison, ce qu'elle en sait est au moins aussi frais, ou n'en diffère
 *  guère (`faitNouvelle`). PUR. */
function saitDeja(s: Jeu, r: RumeurQuiVoyage): boolean {
  if (r.genre === 'garnison') {
    const su = gardesSues(s, observatrice(s, r.porteur))(r.lieu);
    return su !== undefined && (su.dOu === 'vue' || su.jour >= r.jour || !faitNouvelle(su, r.hommes));
  }
  return rumeursDe(s, r.porteur).some((x) => memeSujet(r, x)) || (r.genre === 'site'
    ? lieuxConnus(s, r.porteur).has(r.lieu)
    : r.compagnie.id === r.porteur || griefsDuMonde(s).some((g) => g.objet.uid === r.objet.id && g.compagnie === r.porteur));
}

/** Ce que la compagnie `de` apprendrait à la compagnie `vers` au lieu `lieu` (`aDire`) : rien qu'elle sache, ni aucun site où il
 *  ne reste rien ; la plus récente d'abord. PUR. */
const aApprendre = (s: Jeu, de: IdDeCompagnie, vers: IdDeCompagnie, lieu: IdDeLieu): RumeurQuiVoyage[] =>
  aDire(s, de, vers, lieu).filter((r) => !saitDeja(s, r) && (r.genre !== 'site' || resteAFouiller(s, r.lieu))).sort((a, b) => b.jour - a.jour);

/** Les compagnies `a` et `b` sont-elles du même bord : de la même faction, ou l'une au service de l'autre. PUR. */
const duMemeBord = (s: Jeu, a: Compagnie, b: Compagnie): boolean => (a.faction !== undefined && a.faction === b.faction)
  || [[a, b], [b, a]].some(([maitre, autre]) => detachesDeLaCompagnie(s, maitre.id).some((h) => h.gages?.detacheDe === autre.id));

/** Les ordres du profil de la compagnie `c`, `undefined` à qui n'en suit pas. PUR. */
const ordresDe = (s: Jeu, c: Compagnie) => (c.pilotage ? s.profilsDeCompagnie[c.pilotage.profil]?.ordres : undefined);

/** La compagnie `c` saurait-elle se servir de la rumeur `r` : tenue par un siège, de toute rumeur ; de l'IA, de celle d'un
 *  site, quand son profil explore, et de celle d'une garnison, quand il conquiert. PUR. */
const saitSenServir = (s: Jeu, c: Compagnie, r: RumeurQuiVoyage): boolean =>
  estTenueParUnSiege(s, c.id) || (r.genre !== 'detenteur' && (ordresDe(s, c)?.buts[r.genre === 'site' ? 'explorer' : 'conquerir'] ?? 0) > 0);

/** Ce que la compagnie `vers` paie à la compagnie `de` la rumeur `r`, en sous de cuivre (règle `rumeur-prix`) ; `null` : elle se
 *  donne, entre gens du même bord (`duMemeBord`), à qui ne saurait s'en servir, ou règle éteinte. Valeur maison. PUR.
 *  LRC 036 l.75 */
const prixDeLaRumeur = (s: EtatDuPassage, de: Compagnie, vers: Compagnie, r: RumeurQuiVoyage): number | null =>
  (duMemeBord(s, de, vers) || !saitSenServir(s, vers, r) ? null : regleActive('rumeur-prix', catalogueDu(s)) ?? null);

/** Pourquoi la compagnie de l'IA `c` ne paie pas `prix`, la réserve de son profil gardée (`ordres.reserve`). PUR. */
const refusDeLAcheteuse = (s: EtatDuPassage, c: Compagnie, prix: number): RaisonDuRefus | null =>
  (refusDuMontant(s, fromBrass(prix + (ordresDe(s, c)?.reserve ?? 0)), { compagnie: c.id }) ? { motif: 'contrepartieInsolvable', compagnie: dataLabel(c.label), montant: fromBrass(prix) } : null);

/** Personne de la compagnie `c` n'est debout pour toucher `prix` ; `null` : quelqu'un l'est. PUR. */
const refusDuReceveur = (s: EtatDuPassage, c: Compagnie, prix: number): RaisonDuRefus | null =>
  (membresDebout(s, c.id).length ? null : { motif: 'contrepartieInsolvable', compagnie: dataLabel(c.label), montant: fromBrass(prix) });

/** La compagnie `r.porteur` apprend la rumeur `r` de la compagnie `de`, `contre` ce qu'elle a coûté ; le groupe la garde aussi à
 *  ses pistes. */
function apprendre(get: Get, set: Set, r: RumeurQuiVoyage, de: IdDeCompagnie, contre?: ContreUneRumeur): void {
  set((s: Jeu) => ({ rumeurs: avecLaRumeur(s, r) }));
  if (r.porteur === get().compagnieDuGroupe) get().ecrireAuJournal(pisteDeLaRumeur(get(), r));
  journaliserLaRumeur(get, r, de, contre);
}

/** La compagnie `r.porteur` achète la rumeur `r` à la compagnie `de` au prix `prix`, en sous de cuivre, que touche le premier de
 *  ses membres debout. */
function acheter(get: Get, set: Set, r: RumeurQuiVoyage, de: IdDeCompagnie, prix: number): void {
  const montant = fromBrass(prix);
  const receveur = garanti(membresDebout(get(), de)[0], de, 'receveur du prix');
  const source = { libelle: t('rumeur.achat') };
  const paye = garanti(payFromGroup(get, set, montant, { motif: 'service', source }, cotisationDeLaCompagnie(get(), r.porteur)), r.porteur, 'prix payé');
  get().ecrireAuJournal([...paye.faits, ...creditBourse(get, set, receveur.id, montant, source)]);
  apprendre(get, set, r, de, 'paiement');
}

/** À chaque lieu, chaque compagnie en lice dit à celles qui lui parlent (`seParlent`) ce qu'elles ignorent (`aApprendre`), pour rien ou
 *  au prix de l'IA qui peut le payer (`prixDeLaRumeur`) : ce qu'elle savait à l'ouverture, pas ce qu'elle vient d'apprendre. Une
 *  compagnie tenue par un siège écoute ce qui se donne, n'achète et ne dit rien d'elle-même. Valeur maison du tour. Lustria 84 l.9-11 */
export function passerLesRumeurs(get: Get, set: Set): void {
  const s = get();
  const parlent = seParlent(s);
  const auLieu = s.compagnies.filter((c) => c.position && enLice(s, c));
  for (const vers of auLieu) {
    const { lieu } = vers.position!;
    for (const de of auLieu) {
      if (de === vers || de.position!.lieu !== lieu || estTenueParUnSiege(s, de.id) || !parlent(de, vers, lieu)) continue;
      for (const r of aApprendre(s, de.id, vers.id, lieu)) {
        if (saitDeja(get(), r)) continue;
        const prix = prixDeLaRumeur(s, de, vers, r);
        if (prix === null) apprendre(get, set, r, de.id);
        else if (!estTenueParUnSiege(s, vers.id) && !refusDuReceveur(get(), de, prix) && !refusDeLAcheteuse(get(), vers, prix)) acheter(get, set, r, de.id, prix);
      }
    }
  }
}

/** Un geste du groupe sur une rumeur à l'écran du lieu, auprès de la compagnie `compagnie` : sa valeur au choix (`fenetreChoisir`), le
 *  héros qui devrait la Faveur, la rumeur telle que la garderait qui l'apprend, son prix en sous de cuivre (`null` : elle se donne). */
export interface GesteDeRumeur {
  compagnie: IdDeCompagnie; axe: 'acheterLaRumeur' | 'payerDUneFaveur' | 'cederLaRumeur'; valeur: string; heros?: IdDeHeros;
  rumeur: RumeurQuiVoyage; prix: number | null; refus: RaisonDuRefus | null;
}

/** Pourquoi le groupe ne cède pas la rumeur `r` à la compagnie de l'IA `vers`, au prix `prix` : elle le sait déjà, il a vu qu'il
 *  n'y reste rien (`vue`), ou elle ne peut la payer. PUR. */
function refusDeCeder(s: EtatDuPassage, vers: Compagnie, r: RumeurQuiVoyage, prix: number | null, vue: boolean): RaisonDuRefus | null {
  if (saitDeja(s, r)) return { motif: 'rumeurConnue', qui: dataLabel(vers.label) };
  if (vue && r.genre === 'site' && !resteAFouiller(s, r.lieu)) return { motif: 'siteFouille', qui: dataLabel(placeById(s.worldMap!, r.lieu)?.label, r.lieu) };
  return prix === null ? null : refusDeLAcheteuse(s, vers, prix);
}

/** Les gestes du groupe sur les rumeurs au lieu où il se tient, un tour en cours, auprès de chaque compagnie de l'IA qui lui
 *  parle : la plus récente de celles qu'elle vendrait, contre son prix ou une Faveur mineure de l'un de ses héros, un à la fois
 *  pour chaque compagnie ; et chacune des siennes dont elle saurait se servir, une garnison si elle ignore ce qu'il en sait. Rien pour un groupe qu'une compagnie emploie. PUR.
 *  LRC 036 l.75 ; DSLF 066 l.13 ; LDB 23 l.137-145 */
export function gestesDeRumeur(s: EtatDuPassage): GesteDeRumeur[] {
  const groupe = compagnieParId(s, s.compagnieDuGroupe);
  const lieu = groupe?.position?.lieu;
  if (!groupe || lieu === undefined || !s.tourDeCampagne || !s.worldMap || employeurDuGroupe(s) || !membresDebout(s, groupe.id).length) return [];
  const parlent = seParlent(s);
  const vues = new Set(rumeursDe(s, groupe.id).flatMap((r) => (r.genre === 'site' && r.vue ? [r.lieu] : [])));
  return s.compagnies.filter((c) => c.position?.lieu === lieu && !estTenueParUnSiege(s, c.id) && enLice(s, c) && parlent(c, groupe, lieu)).flatMap((c): GesteDeRumeur[] => {
    const aVendre = aApprendre(s, c.id, groupe.id, lieu).flatMap((rumeur) => {
      const prix = prixDeLaRumeur(s, c, groupe, rumeur);
      return prix === null ? [] : [{ compagnie: c.id, valeur: c.id, rumeur, prix }];
    }).slice(0, 1);
    const dejaDue: RaisonDuRefus | null = s.favors.some((f) => f.sens === 'due' && f.creancier === c.id) ? { motif: 'faveurDejaDue', qui: dataLabel(c.label) } : null;
    return [
      ...aVendre.map((o): GesteDeRumeur => ({ ...o, axe: 'acheterLaRumeur', refus: refusDuReceveur(s, c, o.prix) ?? refusDuMontant(s, fromBrass(o.prix), cotisationDeLaCompagnie(s, groupe.id)) })),
      ...aVendre.flatMap((o) => s.party.filter((h) => !h.dead).map((h): GesteDeRumeur => ({ ...o, axe: 'payerDUneFaveur', heros: h.id, refus: dejaDue }))),
      ...aDire(s, groupe.id, c.id, lieu).filter((r) => saitSenServir(s, c, r) && (r.genre !== 'garnison' || !saitDeja(s, r))).map((rumeur): GesteDeRumeur => {
        const prix = prixDeLaRumeur(s, groupe, c, rumeur);
        return { compagnie: c.id, axe: 'cederLaRumeur', valeur: `${c.id}/${cleDeLaRumeur(rumeur)}`, rumeur, prix, refus: refusDeCeder(s, c, rumeur, prix, rumeur.genre === 'site' && vues.has(rumeur.lieu)) };
      }),
    ];
  });
}

/** Les rumeurs que le groupe peut céder au lieu, à qui (`gestesDeRumeur`). PUR. */
export const rumeursACeder = (s: EtatDuPassage): GesteDeRumeur[] => gestesDeRumeur(s).filter((g) => g.axe === 'cederLaRumeur');

/** Le geste d'axe `axe` et de valeur `valeur` que joue le groupe (`gestesDeRumeur`). */
const gesteJoue = (get: Get, axe: GesteDeRumeur['axe'], valeur: string): GesteDeRumeur =>
  garanti(gestesDeRumeur(get()).find((g) => g.axe === axe && g.valeur === valeur), valeur, 'geste de rumeur offert');

/** Le groupe achète à la compagnie `compagnie` la rumeur qu'elle lui vend, à son prix. LRC 036 l.75 */
export function acheterLaRumeur(get: Get, set: Set, compagnie: IdDeCompagnie): void {
  const { rumeur, prix } = gesteJoue(get, 'acheterLaRumeur', compagnie);
  acheter(get, set, rumeur, compagnie, garanti(prix, compagnie, 'prix de la rumeur'));
}

/** Le héros `heros` doit une Faveur mineure à la compagnie `compagnie`, qui dit au groupe la rumeur qu'elle lui vend.
 *  DSLF 066 l.13 ; LDB 23 l.137-145 */
export function payerDUneFaveur(get: Get, set: Set, compagnie: IdDeCompagnie, heros: IdDeHeros): void {
  const { rumeur } = gesteJoue(get, 'payerDUneFaveur', compagnie);
  const nom = garanti(compagnieParId(get(), compagnie), compagnie, 'compagnie qui vend').label;
  grantFavor(get, set, heros, 'mineure', nom, t('favor.rumeur.desc', { compagnie: nom }), 'due', { creancier: compagnie });
  apprendre(get, set, rumeur, compagnie, 'faveur');
}

/** Le groupe cède la rumeur `id` (`<compagnie>/<rumeur>`) à la compagnie qu'elle nomme, au prix ou pour rien, et la garde. */
export function cederLaRumeur(get: Get, set: Set, id: IdDeRumeurACeder): void {
  const { rumeur, prix } = gesteJoue(get, 'cederLaRumeur', id);
  if (prix === null) apprendre(get, set, rumeur, get().compagnieDuGroupe);
  else acheter(get, set, rumeur, get().compagnieDuGroupe, prix);
}
