/**
 * LES ÉCLAIREURS AU TOUR DE CAMPAGNE (`ReglageDuTour.eclaireurs`, MyEdO/game#7875) : une bande envoie un membre par tour à un lieu
 * qu'elle ne voit pas. Il est au loin (`Compagnie.eclaireur`) jusqu'à la clôture du tour, où ses Tests tombent à l'insu de tous et où son
 * rapport, vrai ou faux, s'écrit dans ce dont la bande se souvient (`noyau/vueDesBandes.ts`). ADE II 28 l.46
 */
import { catalogueDu } from '../engine/catalogueDu';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { idDuMetier } from '../data/schemas/catalogue/libelles';
import type { FaitDuTour } from '../engine/journal';
import type { ButDeCampagne } from '../engine/butsDeCampagne';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { nomDe } from '../engine/nom';
import { testDeRegle } from '../engine/reglesChiffrees';
import type { TestDe } from '../engine/ruleRefs';
import type { Combatant } from '../engine/types';
import type { IdDeLieu } from '../lib/idDeLieu';
import { dataLabel } from '../data/schemas/dataLabel';
import { eclaireursDuTour } from './renseignement';
import { garanti } from '../lib/garanti';
import { enSecret, semeLesHommes } from './approches';
import { connaitLesPrisonniers } from './captifs';
import { avecLaCompagnie, compagnieParId, designeLaCompagnie, enLice, hommesDebout, membresDebout } from './compagnies';
import type { IdDeCompagnie } from './designations';
import type { BandeVue } from './etatDesCompagnies';
import type { Compagnie, Jeu } from './etat';
import type { Get, Set as SetFn } from './flowTypes';
import { seBattent } from './hostilites';
import { capturer, ecrireLeDetenu } from './justiceFlow';
import { chefDeBande } from './lieutenants';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { direLeSort, leCaptif } from './prisonniers';
import { deSansFenetre, tirerLeCombineEnSecret, type TestSecret } from './testSansFenetre';
import { avecLeRapport, bandesRappeleesA, bandesTrouveesA, lieuxAEclairer, lieuxHorsDeVue } from './vueDesBandes';
import { designeLeLieu } from './worldMap';

type EnJeu = Jeu & Partial<CatalogueDeLaPartie>;

const REGLE = 'eclaireurs-en-campagne';

const TESTS = ['approcher', 'observer'] as const satisfies readonly TestDe<typeof REGLE>[];

/** Le Test nommé `cle` du héros `h`, tel qu'il se tire en secret. PUR. */
function testDe(h: Combatant, cle: (typeof TESTS)[number], cat: Catalogue): TestSecret {
  const { skill, difficulty } = testDeRegle(REGLE, cle, cat);
  return enSecret(h, { skill }, difficulty, cat);
}

/** Celui de la compagnie `c` qui part en éclaireur, hors son chef : le membre debout dont la moins bonne des deux lectures du Test combiné est la meilleure, ses `chances`
 *  sur cent ; `undefined` : personne. PUR. ADE II 28 l.46 ; LDB 12 l.202-206 */
export function meilleurEclaireur(s: EnJeu, c: Compagnie): { membre: Combatant; heros: string; chances: number } | undefined {
  const cat = catalogueDu(s), chef = chefDeBande(s, c.id)?.id;
  return membresDebout(s, c.id).filter((h) => h.id !== chef)
    .map((membre) => ({ membre, heros: nomDe(membre), chances: Math.min(...TESTS.map((cle) => testDe(membre, cle, cat).cible.valeur)) }))
    .reduce<ReturnType<typeof meilleurEclaireur>>((a, b) => (a && a.chances >= b.chances ? a : b), undefined);
}

/** Ce qui empêche la compagnie `id` d'envoyer un éclaireur au lieu `lieu` ; `null` : il part. PUR. MyEdO/game#7875 */
export function refusDEclairer(s: EnJeu, id: IdDeCompagnie, lieu: IdDeLieu): RaisonDuRefus | null {
  const c = compagnieParId(s, id);
  if (!c || !s.reglageDuTour?.eclaireurs || !s.tourDeCampagne) return { motif: 'aucunTour' };
  const compagnie = dataLabel(c.label);
  if (c.eclaireur) return { motif: 'eclaireurEnRoute', compagnie };
  if (!meilleurEclaireur(s, c)) return { motif: 'eclaireurSeul', compagnie };
  if (lieuxAEclairer(s, c).includes(lieu)) return null;
  return lieuxHorsDeVue(s, c).includes(lieu) ? { motif: 'ordreNonOffert' } : { motif: 'lieuEnVue', lieu: dataLabel(designeLeLieu(s.worldMap, lieu).nom) };
}

/** Le meilleur éclaireur de la compagnie `id` part au lieu `lieu`, qu'aucun refus ne ferme (`refusDEclairer`). */
export function partirEnEclaireur(get: Get, set: SetFn, id: IdDeCompagnie, lieu: IdDeLieu): void {
  const { membre } = garanti(meilleurEclaireur(get(), garanti(compagnieParId(get(), id), id, 'compagnie')), id, 'éclaireur');
  set((s: Jeu) => ({ compagnies: avecLaCompagnie(s.compagnies, id, (c) => ({ ...c, eclaireur: { membre: membre.id, lieu } })) }));
}

/** Ce qu'un éclaireur reconnaît de chacun des `membres` : son métier (`idDuMetier`). PUR. */
const sortesDe = (membres: readonly Combatant[], cat: Catalogue): string[] => membres.flatMap((h) => idDuMetier(h, cat) ?? []);

/** Ce que rapporte vraiment un éclaireur de la compagnie `x`. */
const vraiRapport = (s: EnJeu, x: Compagnie, lieu: IdDeLieu): BandeVue =>
  ({ lieu, minute: s.gameTime, effectif: hommesDebout(s, x.id), composition: sortesDe(membresDebout(s, x.id), catalogueDu(s)) });

/** Ce qu'un éclaireur trompé rapporte de la compagnie `x`, crue de `vrai` hommes : un effectif faussé au dé, faussé d'au plus
 *  `fauxRapportPct`, en plus ou en moins, jamais le vrai, et ses membres à la mesure. Valeur maison. */
function fauxRapport(s: EnJeu, x: Compagnie, lieu: IdDeLieu, vrai: number): BandeVue {
  const de = deSansFenetre({ n: 1, sides: 10 });
  const ecart = de <= 5 ? de - 6 : de - 5;
  const arrondi = Math.round((vrai * (500 + ecart * eclaireursDuTour(catalogueDu(s)).fauxRapportPct)) / 500);
  const faux = Math.max(1, arrondi !== vrai ? arrondi : vrai + Math.sign(ecart));
  const effectif = faux === vrai ? vrai + 1 : faux;
  const vraies = sortesDe(membresDebout(s, x.id), catalogueDu(s));
  const n = vraies.length ? Math.max(1, Math.round((vraies.length * effectif) / Math.max(1, hommesDebout(s, x.id)))) : 0;
  return { lieu, minute: s.gameTime, effectif, composition: Array.from({ length: n }, (_, i) => vraies[i % vraies.length]) };
}

/** La bande la plus proche du lieu `lieu` à prendre l'éclaireur de la compagnie `c` : hostile et en lice, qui fait des prisonniers, au
 *  lieu même, sinon à un lieu qu'une route y joint. PUR. */
function preneurDEclaireur(s: EnJeu, c: Compagnie, lieu: IdDeLieu): Compagnie | undefined {
  const battent = seBattent(s);
  const voisins = (s.worldMap?.routes ?? []).flatMap(({ a, b }) => (a.id === lieu ? [b.id] : b.id === lieu ? [a.id] : []));
  return [lieu, ...voisins].flatMap((l) => s.compagnies.filter((x) => x.id !== c.id && !x.garde && !x.candidats && x.position?.lieu === l
    && enLice(s, x) && connaitLesPrisonniers(s, x) && battent(c, x, { lieu: l })))[0];
}

/** L'éclaireur `h` de la compagnie `id` rentre du lieu `lieu` : son rapport, ou l'Échec Stupéfiant qui le fait prendre s'il ne sème pas ses
 *  poursuivants ; bredouille sans poursuivant. ADE II 28 l.46 ; LDB 18 l.46 */
function rentrer(get: Get, set: SetFn, id: IdDeCompagnie, h: Combatant, lieu: IdDeLieu): void {
  const s: EnJeu = get();
  const cat = catalogueDu(s);
  const c = garanti(compagnieParId(s, id), id, 'compagnie de l’éclaireur');
  const dire = (vues: Extract<FaitDuTour, { genre: 'eclaireur' }>['vues']) => get().ecrireAuJournal({ sorte: 'tour', fait: {
    genre: 'eclaireur', numero: s.tourDeCampagne!.numero, compagnie: designeLaCompagnie(s, id), heros: { id: h.id, nom: nomDe(h) }, lieu: designeLeLieu(s.worldMap, lieu), vues,
  } });
  const { reussi, sl } = tirerLeCombineEnSecret([testDe(h, 'approcher', cat), testDe(h, 'observer', cat)], cat);
  if (!reussi && sl <= eclaireursDuTour(cat).drDeLaPoursuite) {
    const preneur = preneurDEclaireur(s, c, lieu);
    if (!preneur || semeLesHommes(s, h, membresDebout(s, preneur.id)) || !capturer(get, set, h.id, preneur.id)) return void dire(null);
    ecrireLeDetenu(set, h.id, (d) => ({ ...d, lieu: { lieu: garanti(preneur.position, preneur.id, 'lieu du preneur').lieu } }));
    return direLeSort(get, 'pris', leCaptif(get(), h.id), 1);
  }
  const trouvees = bandesTrouveesA(s, c, lieu);
  const absentes = bandesRappeleesA(s, c, lieu).filter(({ bande }) => !trouvees.some((x) => x.id === bande.id));
  const vues = reussi ? trouvees.map((bande) => ({ bande, vue: vraiRapport(s, bande, lieu) }))
    : [...trouvees.map((bande) => ({ bande, vrai: hommesDebout(s, bande.id) })), ...absentes.map(({ bande, souvenir }) => ({ bande, vrai: souvenir.effectif }))]
      .map(({ bande, vrai }) => ({ bande, vue: fauxRapport(s, bande, lieu, vrai) }));
  set(avecLeRapport(s, c, lieu, Object.fromEntries(vues.map(({ bande, vue }) => [bande.id, vue]))));
  dire(vues.map(({ bande, vue }) => ({ bande: designeLaCompagnie(s, bande.id), effectif: vue.effectif })));
}

/** Les éclaireurs rentrent à la clôture du tour, dans l'ordre des compagnies ; celui qui n'est plus debout ne rapporte rien. */
export function rentrerLesEclaireurs(get: Get, set: SetFn): void {
  for (const { id, eclaireur } of get().compagnies) {
    if (!eclaireur) continue;
    set((s: Jeu) => ({ compagnies: avecLaCompagnie(s.compagnies, id, ({ eclaireur: _rentre, ...c }) => c) }));
    const h = membresDebout(get(), id).find((x) => x.id === eclaireur.membre);
    if (h) rentrer(get, set, id, h, eclaireur.lieu);
  }
}

/** La compagnie de l'IA `id` envoie un éclaireur au lieu que vise son motif `motif` de chasse ou de conquête
 *  quand elle n'en connaît pas les défenseurs : hors de sa vue, et rien ne lui en est rapporté ce tour-ci. Valeur maison. MyEdO/game#7875 */
export function eclaireurDeLIA(get: Get, set: SetFn, id: IdDeCompagnie, motif: { readonly but: ButDeCampagne; readonly cible: { readonly lieu: IdDeLieu } } | undefined): void {
  const s: EnJeu = get();
  const c = compagnieParId(s, id);
  if (!c?.pilotage || !motif || (motif.but !== 'chasser' && motif.but !== 'conquerir') || !s.tourDeCampagne) return;
  const { lieu } = motif.cible;
  const { debut } = s.tourDeCampagne;
  if (Object.values(c.aVu ?? {}).some((v) => v.lieu === lieu && v.minute >= debut)) return;
  if (membresDebout(s, id).length >= eclaireursDuTour(catalogueDu(s)).hommesPourEclairer && refusDEclairer(s, id, lieu) === null) partirEnEclaireur(get, set, id, lieu);
}
