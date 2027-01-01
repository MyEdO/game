/**
 * DÉFENDRE CE QU'ON TIENT (`ReglageDuTour.defense`, MyEdO/game#5215) : à la fin du temps du tour, la bande dont on envahit un lieu
 * qu'elle tient, elle sortie ailleurs, apprend qui est là et choisit : rentrer le défendre, sa sortie abandonnée, ou la continuer.
 * Celles de l'IA choisissent l'une après l'autre, selon le caractère de leur chef, puis celles d'un siège : l'envahisseur rentré chez lui ne menace plus personne.
 */
import { enPhrase, listeEt, t } from '../../i18n';
import { graineDerivee } from '../../engine/dice';
import { garanti } from '../../lib/garanti';
import type { IdDeLieu } from '../../lib/idDeLieu';
import { lieuxTenus } from '../camps';
import { compagnieParId, designeLaCompagnie, enLice, hommesDebout, membresDebout } from '../compagnies';
import { bandeCroisee, designeLeMembre, type bandesCroisees, type Croisement } from '../croisement';
import type { IdDeCompagnie } from '../designations';
import { cloturer, comptePorteursDeSuite } from '../effets/suites';
import { MAIN_RENDUE } from '../effets/marche';
import type { Compagnie, Jeu } from '../etat';
import type { Get, Set } from '../flowTypes';
import { gardeDuLieu } from '../garde';
import { seBattent } from '../hostilites';
import { chefDeBande } from '../lieutenants';
import type { CascadeStep } from '../pendings/cascade';
import { choiceStep, openSequence } from '../rollSeam';
import { estTenueParUnSiege } from '../sieges';
import type { BuiltCascadeStep } from '../stepBrand';
import { effectifEnVue } from '../vueDesBandes';
import { designeLeLieu } from '../worldMap';
import { gagner } from './cloture';
import { choixSansSiege, sansLaCompagnie } from './deroule';
import { avecLeTour, journaliser } from './journal';
import { aPrendre, aUnMembreDebout, preneusesAuLieu } from './presence';

/** Les lieux que tient la bande `c`, elle ailleurs, où se tiennent sans garde qui les en empêche des bandes qui les prendraient : le croisement qu'elle y
 *  trouverait. PUR. */
export function lieuxEnvahis(s: Jeu, c: Compagnie): Croisement[] {
  const ailleurs = c.position?.lieu;
  if (ailleurs === undefined || c.garde || !enLice(s, c) || !aUnMembreDebout(s, c.id)) return [];
  const seBat = seBattent(s);
  return lieuxTenus(s, c).flatMap(({ id: lieu }) => {
    if (lieu === ailleurs || gardeDuLieu(s, lieu)) return [];
    const battent: Croisement['battent'] = (a, b) => seBat(a, b, { lieu });
    const preneuses = preneusesAuLieu(s, lieu).filter((d) => battent(c, d) && aPrendre(s, d.faction, lieu));
    return preneuses.length ? [{ lieu, presentes: [c, ...preneuses], bandes: [c], battent }] : [];
  });
}

/** La bande `id` abandonne sa sortie et rentre défendre le lieu `lieu`, dit au journal (fait `defense`). */
function rentrerDefendre(get: Get, set: Set, id: IdDeCompagnie, lieu: IdDeLieu): void {
  avecLeTour(set, (tour) => ({ ...tour, trajets: sansLaCompagnie(tour.trajets, id) }));
  gagner(get, set, id, lieu);
  const s = get(), chef = designeLeMembre(chefDeBande(s, id));
  journaliser(get, { genre: 'defense', numero: s.tourDeCampagne!.numero, lieu: designeLeLieu(s.worldMap, lieu), compagnie: designeLaCompagnie(s, id), ...(chef ? { chef } : {}) });
}

const DEFENDRE = 'defendre:';

/** L'étape où la bande `c`, qu'un siège tient, choisit devant les lieux `envahis` ; sans réponse, elle continue sa sortie. PUR. */
function etapeDeLaDefense(s: Jeu, c: Compagnie, envahis: readonly Croisement[]): BuiltCascadeStep | undefined {
  const nomDuLieu = (lieu: IdDeLieu) => designeLeLieu(s.worldMap, lieu).nom;
  const intrus = ({ presentes }: Croisement) => listeEt(presentes.filter((d) => d !== c).map((d) => t('step.defenseDuLieu.bande', { bande: designeLaCompagnie(s, d.id).nom, n: effectifEnVue(s, c, d) })));
  return choiceStep({
    id: `defense-${c.id}`, kind: 'defenseDuLieu', actorId: membresDebout(s, c.id)[0].id,
    label: t('step.defenseDuLieu', { attaques: listeEt(envahis.map((x) => t('step.defenseDuLieu.attaque', { bandes: intrus(x), lieu: nomDuLieu(x.lieu) }))) }),
    options: [
      ...envahis.map((x) => ({ key: `${DEFENDRE}${x.lieu}`, label: t('opt.defense.defendre', { lieu: enPhrase(nomDuLieu(x.lieu)) }), detail: t('opt.defense.defendre.detail') })),
      { key: 'continuer', label: t('opt.defense.continuer', { lieu: nomDuLieu(c.position!.lieu) }), detail: t('opt.defense.continuer.detail', { lieux: listeEt(envahis.map((x) => enPhrase(nomDuLieu(x.lieu)))) }) },
    ],
    defaultChoice: 'continuer',
    meta: { lieu: envahis[0].lieu, compagnies: [c.id], differeLaSuite: true },
  });
}

/** Les bandes qui envahissent les lieux de celle de l'étape `etape` (`etapeDeLaDefense`), où, et les hommes debout de celle-ci (`siens`) ; `undefined` : une
 *  autre étape. PUR. */
export function bandesQuiEnvahissent(s: Jeu, etape: CascadeStep | null | undefined): ReturnType<typeof bandesCroisees> {
  const c = etape?.kind === 'defenseDuLieu' ? compagnieParId(s, garanti(etape.meta?.compagnies, 'compagnies', 'bande qui défend')[0]) : undefined;
  if (!c) return undefined;
  const bandes = lieuxEnvahis(s, c).flatMap((x) => x.presentes.filter((d) => d !== c).map((d) => bandeCroisee(s, c, d, x.lieu, 'envahit')));
  return { lieu: listeEt([...new Set(bandes.map((b) => b.lieu))]), siens: hommesDebout(s, c.id), bandes };
}

/** Applique le choix de l'étape `etape` (`etapeDeLaDefense`) ; le lieu que nul n'envahit plus se passe d'elle. */
export function jugerLaDefense(get: Get, set: Set, { chosen, meta }: CascadeStep): void {
  const s = get(), c = compagnieParId(s, garanti(meta?.compagnies, 'compagnies', 'bande qui défend')[0]);
  const envahi = c && lieuxEnvahis(s, c).find((x) => `${DEFENDRE}${x.lieu}` === chosen);
  if (envahi) rentrerDefendre(get, set, c.id, envahi.lieu);
}

/** Les compagnies de `s` dans l'ordre où elles choisissent ce tour, tiré à la graine du tour. PUR. */
function ordreDesChoix({ compagnies, tourDeCampagne }: Jeu): IdDeCompagnie[] {
  const { graine, numero } = garanti(tourDeCampagne, 'tourDeCampagne', 'défense');
  const rangs = new Map(compagnies.map((c) => [c.id, graineDerivee(graine, numero, 'defense', c.id)]));
  return [...rangs.keys()].sort((a, b) => rangs.get(a)! - rangs.get(b)!);
}

/** Avant de dénouer les lieux du tour (clôture `denouerLesLieux`), chaque bande dont un lieu est envahi choisit (`lieuxEnvahis`), dans l'ordre du tour (`ordreDesChoix`) : celles
 *  de l'IA tour à tour, selon leur chef (`choixSansSiege`), au premier lieu qu'il défendrait, puis celles d'un siège en une séquence. */
export function defendreLesLieux(get: Get, set: Set): void {
  const bandes = get().reglageDuTour!.defense ? ordreDesChoix(get()) : [];
  const auSiege = bandes.filter((id) => estTenueParUnSiege(get(), id));
  for (const id of bandes.filter((b) => !auSiege.includes(b))) {
    const c = compagnieParId(get(), id)!;
    const x = lieuxEnvahis(get(), c).find((e) => choixSansSiege(get, set, e, c, false) === 'attaquer');
    if (x) rentrerDefendre(get, set, id, x.lieu);
  }
  const s = get();
  const etapes = auSiege.flatMap((id) => {
    const c = compagnieParId(s, id)!, envahis = lieuxEnvahis(s, c);
    return envahis.length ? etapeDeLaDefense(s, c, envahis) ?? [] : [];
  });
  const avant = comptePorteursDeSuite(get());
  if (etapes.length) openSequence(get, set, { title: t('tour.defense.titre'), purpose: 'sequence', steps: etapes });
  cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, [{ verbe: 'denouerLesLieux' }]);
}
