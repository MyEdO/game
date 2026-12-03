/**
 * LE PILOTE DES COMPAGNIES DE L'IA (MyEdO/game#5214, design v3 D4) : à l'entretien de l'horloge, chaque compagnie pilotée
 * joue un tour par période échue depuis son dernier tour (`jouerLesToursDesCompagnies`). Un tour reçoit d'abord la
 * récompense de sa période, un fait du monde (l'op `px`, `jouerLesOpsDuMonde`), puis son pilote joue par les seuls verbes
 * du joueur (`jouerPourLIA`) : il engage la recrue suivante si l'effectif vivant est incomplet, puis fait suivre son plan à
 * chaque membre (`suivreLePlanDuHeros`).
 */
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { IdDeCompagnie } from './designations';
import type { ProfilDeCompagnie, RecrueDuProfil } from './profilsDeCompagnie';
import type { HerosEngage } from './creation/engagement';
import type { Combatant } from '../engine/types';
import type { RNG } from '../engine/dice';
import { avecLaCompagnie, compagnieParId, effectifDeLaCompagnie, membreParId } from './compagnies';
import { jouerPourLIA } from './cascade';
import { jouerLesOpsDuMonde } from './opsDuMonde';
import { entreesDesOpsDuMonde } from './combatEffects';
import { surfaceTientLaMain } from './modalArbiter';
import { battleRng } from './battleRng';
import { WORLD_STEP_OWNER } from './pendings';
import { especesOffertes, newDraft, rollDraftName, tirerUneEspeceOfferte, withCareer, withSpecies } from './creation/brouillon';
import { fillDraftDefaults } from './creation/defauts';

/** Plus grande graine de création tirée. */
const GRAINE_MAX = 0x7fffffff;

/** Un tour de compagnie se joue-t-il sur `s` : hors combat, étal fermé, aucune fenêtre qui tienne la main. */
const tourJouable = (s: Jeu): boolean => !s.battle && !s.merchant && !surfaceTientLaMain(s);

/** La recrue suivante du profil `p` pour l'effectif vivant `vivants` : la première dont la carrière manque à l'effectif,
 *  chaque membre vivant couvrant une recrue de sa carrière ; aucune si l'effectif est complet. */
function recrueSuivante(p: ProfilDeCompagnie, vivants: readonly Combatant[]): RecrueDuProfil | undefined {
  if (vivants.length >= p.effectif) return undefined;
  const carrieres: (string | undefined)[] = vivants.map((h) => h.career);
  return p.recrues.find((r) => {
    const i = carrieres.indexOf(r.carriere);
    if (i < 0) return true;
    carrieres.splice(i, 1);
    return false;
  });
}

/** L'engagement de la recrue `r` : un brouillon de création tiré à `rng` (graine, nom, et l'espèce que la recrue ne fixe
 *  pas parmi celles qui offrent sa carrière), complété par les défauts de la création (`fillDraftDefaults`), sous le plan
 *  et le budget de la recrue ; aucun si aucune espèce n'offre sa carrière. */
function engagementDeLaRecrue(r: RecrueDuProfil, rng: RNG): HerosEngage | undefined {
  const vierge = newDraft(rng.int(1, GRAINE_MAX));
  const espece = r.espece ?? tirerUneEspeceOfferte(vierge, rng, { especes: especesOffertes(vierge).map((e) => e.id), carriere: r.carriere });
  if (typeof espece !== 'string') return undefined;
  const brouillon = fillDraftDefaults(rollDraftName(withCareer(withSpecies(vierge, espece), r.carriere), rng.int(1, GRAINE_MAX)), 'presentation');
  return { brouillon, budget: r.budget, ...(r.plan !== undefined ? { plan: r.plan } : {}) };
}

/** Le pilote de la compagnie `compagnie` sous le profil `p` : il engage la recrue suivante (`recrueSuivante`) au siège du
 *  monde, la décision de groupe qu'est un engagement par budget, puis fait suivre son plan à chaque membre vivant, à son
 *  siège. Chaque geste ne tient que les verbes du joueur (`jouerPourLIA`) ; son refus se tait, il se lit à l'état inchangé,
 *  comme celui du pilote IA en combat. */
function jouerLePilote(get: Get, compagnie: IdDeCompagnie, p: ProfilDeCompagnie): void {
  const vivants = () => effectifDeLaCompagnie(get(), compagnie).filter((h) => !h.dead);
  const recrue = recrueSuivante(p, vivants());
  const engagement = recrue && engagementDeLaRecrue(recrue, battleRng());
  if (engagement) jouerPourLIA(get, WORLD_STEP_OWNER, (actions) => actions.recruterLeHeros(engagement, compagnie));
  for (const { id } of vivants()) jouerPourLIA(get, id, (actions) => actions.suivreLePlanDuHeros(id));
}

/** La récompense d'une période du profil `p` (l'op `px` de son terme de barème), un fait du monde joué sur les membres de
 *  la compagnie `compagnie`, le premier pour référent. LDB 51 l.232-249 ; CRB 076 l.127-138 */
function recompenser(get: Get, set: Set, compagnie: IdDeCompagnie, p: ProfilDeCompagnie): void {
  const membres = effectifDeLaCompagnie(get(), compagnie).map((h) => h.id);
  const { lignes } = jouerLesOpsDuMonde(get, set, [{ op: 'px', amount: p.recompense }], {
    label: compagnieParId(get(), compagnie)?.label, rng: battleRng(),
    referent: () => (membres.length ? membreParId(get(), membres[0]) : undefined), heros: () => membres,
  });
  for (const entree of entreesDesOpsDuMonde(lignes)) get().ecrireAuJournal(entree);
}

/** Les tours dus des compagnies pilotées : pour chacune, un tour par période échue depuis `dernierTour`, qui avance d'une
 *  période AVANT le tour qu'il date (un verbe du tour qui fait passer le temps ne rejoue pas la même période). Le tour ne
 *  se joue que s'il est jouable (`tourJouable`), relu avant chaque tour : sinon ce tour et les suivants, de toutes les
 *  compagnies, attendent l'entretien suivant, leur date gardée. */
export function jouerLesToursDesCompagnies(get: Get, set: Set): void {
  for (const { id } of get().compagnies) {
    for (;;) {
      const s = get();
      const pilotage = compagnieParId(s, id)?.pilotage;
      if (!pilotage) break;
      const profil = s.profilsDeCompagnie[pilotage.profil];
      if (s.gameTime - pilotage.dernierTour < profil.periode) break;
      if (!tourJouable(s)) return;
      const dernierTour = pilotage.dernierTour + profil.periode;
      set((etat) => ({ compagnies: avecLaCompagnie(etat.compagnies, id, (c) => ({ ...c, pilotage: { ...pilotage, dernierTour } })) }));
      recompenser(get, set, id, profil);
      jouerLePilote(get, id, profil);
    }
  }
}
