/** Les gestes de la page Rencontres : terrain, mesure et combat joué. */
import { reglerUnePreference } from '../../../src/hote/preferences';
import type { SaisieDAtelier } from '../gestesDAtelier';
import type { LieuDAtelier } from '../vueDAtelier';
import { dessinsDeLaPage, STOCKAGE_DE_LA_PAGE, VIE_DE_LA_PAGE } from '../page';
import { monterLesPlateaux } from '../plateaux';
import { plateauxDesProjets, type PaquetLu } from '../../../src/hote/plateauxDesProjets';
import type { PageOuverte } from './tenue';
import { annoncer, afficher, dire, dessiner, cacherLaVue, rendreLeFocus } from './vue';
import { telecharger } from './sorties';

/** Ce que la mesure tient la page au plus (ms) avant de la rendre. */
const PART_DE_MESURE_MS = 12;

/** La galerie des terrains dans le corps du dialogue ouvert. Fermé ou rouvert entre-temps, son corps n'est plus à la
 *  page : une réponse tardive s'y perd, un échec tardif se tait. */
async function choisirUnTerrain(p: PageOuverte): Promise<void> {
  annoncer(p, 'Les terrains se chargent…');
  const corps = p.dialogues.querySelector<HTMLElement>('.dialogue > .corps')!;
  try {
    const reponse = await fetch('paquets.json');
    if (!reponse.ok) throw new Error(reponse.statusText);
    monterLesPlateaux(corps, plateauxDesProjets(await reponse.json() as PaquetLu[]), ({ scene }) => {
      p.projet.pageDesRencontres.poserSurLeTerrain(scene);
      afficher(p);
    });
  } catch (err) {
    if (corps.isConnected) dire(p, `Les terrains ne se chargent pas : ${(err as Error).message}`);
  }
}

/** Joue la mesure en cours par parts d'un combat : le navigateur dessine et répond entre deux. */
function mesurer(p: PageOuverte): void {
  clearTimeout(p.prochainCombat);
  p.prochainCombat = setTimeout(() => {
    const debut = performance.now();
    const { reste, neuf } = p.projet.pageDesRencontres.avancerLaMesure(() => performance.now() - debut >= PART_DE_MESURE_MS);
    if (neuf) dessiner(p);
    if (reste) mesurer(p);
  });
}

/** L'écran de combat, chargé au premier combat (#7810), et la partie de la rencontre ouverte. */
async function combatAOuvrir(p: PageOuverte) {
  const { ouvrirLeCombat } = await import('../ecranDeCombat');
  return { ouvrirLeCombat, ...p.projet.pageDesRencontres.jouer() };
}

/** Joue la rencontre ouverte. La page se couvre d'abord : aucun geste ne la change pendant le chargement, dont l'échec la
 *  rend et se dit. */
async function jouerLaRencontre(p: PageOuverte): Promise<void> {
  cacherLaVue(p);
  const pret = await combatAOuvrir(p).catch((err: Error) => {
    p.couverte = false;
    afficher(p);
    dire(p, `Le combat ne s’ouvre pas : ${err.message}`);
  });
  if (!pret) return;
  const { ouvrirLeCombat, partie, recus, fin, quitter } = pret;
  window.onbeforeunload = (ev) => ev.preventDefault();
  const revenir = () => {
    window.onbeforeunload = null;
    p.couverte = false;
    afficher(p);
    rendreLeFocus(p, 'jouerLaRencontre');
  };
  ouvrirLeCombat(p.combat, {
    vie: VIE_DE_LA_PAGE, enScene: {}, partie, recus, dessins: dessinsDeLaPage(() => partie.partie.etat()),
    fin(issue) {
      fin(issue);
      revenir();
    },
    quitter(faits) {
      quitter(faits);
      revenir();
    },
  });
}

/** Joue un geste de la page Rencontres ou de ses dialogues, et ce qu'il demande à la page. */
export function menerLesRencontres(p: PageOuverte, action: string, saisie: SaisieDAtelier): void {
  const rencontres = p.projet.pageDesRencontres;
  if (p.enScene.jouer(action)) return;
  rencontres.saisir(action, saisie);
  switch (action) {
    case 'lieu': p.lieu = saisie.k as LieuDAtelier; break;
    case 'cadenceDuCombat': if (saisie.k !== 'auto') reglerUnePreference(STOCKAGE_DE_LA_PAGE, 'combat-cadence', saisie.k); break;
    case 'voirLaRencontre': p.lieu = 'rencontres'; break;
    case 'poserDansLaRencontre': if (!rencontres.dialogue()) p.lieu = 'rencontres'; break;
    case 'mesurerLaRencontre': case 'tirerLaBande': case 'tirerANouveau': mesurer(p); break;
    case 'jouerLaRencontre': return void jouerLaRencontre(p);
    case 'exporterLaRencontre': return telecharger(rencontres.exporter(), (texte) => dire(p, texte));
    case 'exporterLesJournaux': return telecharger(rencontres.exporterLesJournaux(Number.isNaN(saisie.i) ? undefined : saisie.i), (texte) => dire(p, texte), 'txt');
  }
  afficher(p);
  if (action === 'nouvelleRencontre') {
    rendreLeFocus(p, 'nomDeLaRencontre');
    p.scene.querySelector<HTMLInputElement>('[data-a="nomDeLaRencontre"]')!.select();
  }
  if (action === 'changerDeTerrain') void choisirUnTerrain(p);
}
