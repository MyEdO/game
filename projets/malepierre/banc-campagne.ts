// Banc de la campagne de Mordheim (MyEdO/game#5215) : l'IA mène les huit bandes jusqu'à la fin de la campagne lue sous
// chacune d'elles, une partie par bande et par graine donnée en argument (1 sans argument). Une ligne par partie : la semaine et le titre de la fin,
// ou celle où la bande est anéantie, le camp vainqueur, les vivants de la bande, la durée de calcul, les lieux et l'or de
// chaque faction, la réserve de chaque bande ; puis le bilan : les victoires par camp, les semaines de fin et les défaites avant la semaine
// `SEMAINE_PRECOCE` ; et ce que vivent les bandes (`Vecu`), en moyenne par semaine de bande debout. MyEdO/game#7875
// Usage : npx tsx projets/malepierre/banc-campagne.ts 1 2 3
import { ok } from 'node:assert/strict';
import { reglerUnePreference } from '../../src/hote/preferences';
import { choisirSansJoueur } from '../../src/hote/rencontre';
import { jouerLeTourDeCampagne } from '../../src/hote/tour';
import { auCoffre, effectifDeLaCompagnie, PARTICIPANT_LOCAL, PA_PER_CO, toBrass, totalDesBourses, type Jeu } from '../../src/noyau';
import { IDS_DES_BANDES, type Bande } from './livre';
import { JEU } from './partie';
import { campagneSansJoueur } from './suites/bandes.testkit';

/** Les semaines jouées au plus : Mittherbst tombe avant. */
const SEMAINES = 26;
const SEMAINE_PRECOCE = 6;

const rang = (m: ReadonlyMap<string, number>) => [...m].sort((a, b) => b[1] - a[1]);
const liste = (m: ReadonlyMap<string, number>) => rang(m).map(([f, n]) => `${f} ${Math.round(n)}`).join(', ');

/** Ce que vivent les bandes d'une partie : leurs semaines debout, celles sans bataille, prise, fouille ni rencontre, leurs batailles, leurs
 *  prises et leurs fouilles, et leur bourse au début de chaque semaine, en couronnes. MyEdO/game#7875 */
interface Vecu { semaines: number; rien: number; batailles: number; prises: number; fouilles: number; bourses: number }

/** Compte au `vecu` la semaine `numero` de chaque bande debout de l'état `s`. */
function compterLaSemaine(vecu: Vecu, s: Jeu, numero: number): void {
  const faits = s.faitsDuTour.flatMap(({ fait }) => (fait.numero === numero ? [fait] : []));
  for (const c of s.compagnies.filter((x) => x.faction && IDS_DES_BANDES.some((id) => id === x.faction) && !x.garde)) {
    const membres = effectifDeLaCompagnie(s, c.id).filter((h) => !h.dead);
    if (!membres.length) continue;
    const nomme = (ds: readonly { id: string }[] | undefined) => !!ds?.some((d) => d.id === c.id);
    const batailles = faits.filter((f) => f.genre === 'rencontre' && !f.rixe && nomme(f.camps.flat())).length;
    const prises = faits.filter((f) => f.genre === 'prise' && f.tenant.id === c.faction).length;
    const fouilles = faits.filter((f) => (f.genre === 'issue' || f.genre === 'croisement') && nomme(f.fouilles)).length;
    const croisee = faits.some((f) => (f.genre === 'croisement' && nomme(f.compagnies)) || (f.genre === 'embuscade' && (f.bande.id === c.id || f.proie.id === c.id)));
    vecu.semaines++;
    vecu.batailles += batailles;
    vecu.prises += prises;
    vecu.fouilles += fouilles;
    vecu.bourses += toBrass(totalDesBourses(membres)) / PA_PER_CO;
    if (!batailles && !prises && !fouilles && !croisee) vecu.rien++;
  }
}

/** Joue la campagne de la graine `graine` sous la bande `faction`, écrit sa ligne, compte au `vecu` et rend sa semaine de fin et son camp vainqueur. */
function jouerLaCampagne(graine: number, faction: Bande, vecu: Vecu): { semaine: number; gagnee: boolean; vainqueur: string } {
  const debut = performance.now();
  const { o, bande } = campagneSansJoueur(graine, faction);
  const etat = o.partie.etat;
  const vivants = () => effectifDeLaCompagnie(etat(), bande).filter((h) => !h.dead).length;
  const semaine = () => etat().tourDeCampagne!.numero - 1;
  try {
    while (!etat().pendingChapterRecap && vivants() > 0) {
      ok(semaine() < SEMAINES, `graine ${graine} : aucune fin à la semaine ${semaine()}`);
      const { numero } = etat().tourDeCampagne!;
      jouerLeTourDeCampagne(o, JEU, { choisir: choisirSansJoueur });
      compterLaSemaine(vecu, etat(), numero);
    }
    const s = etat();
    const lieux = new Map<string, number>();
    for (const p of s.worldMap!.places) {
      const tenant = p.id in s.tenants ? s.tenants[p.id] : p.tenant;
      const f = tenant && 'faction' in tenant ? tenant.faction.id : 'personne';
      lieux.set(f, (lieux.get(f) ?? 0) + 1);
    }
    const or = new Map<string, number>();
    for (const c of s.compagnies) if (c.faction) or.set(c.faction, (or.get(c.faction) ?? 0) + toBrass(totalDesBourses(effectifDeLaCompagnie(s, c.id))) / PA_PER_CO);
    const [objet] = s.reglageDuTour!.coffre!.objets;
    const reserves = new Map(s.compagnies.flatMap((c) => (auCoffre(c, objet) ? [[c.faction ?? c.id, auCoffre(c, objet)] as const] : [])));
    const fin = s.finsAtteintes[PARTICIPANT_LOCAL];
    // Une fin perdue va à la rivale qui tient le plus de lieux.
    const gagnee = fin !== undefined && !s.campaignNarratif!.clotures.find((c) => c.id === fin)!.perdue;
    const vainqueur = gagnee ? faction : rang(lieux).find(([f]) => f !== faction && IDS_DES_BANDES.some((id) => id === f))?.[0] ?? 'personne';
    console.info(`[banc campagne] ${faction} · graine ${graine} · semaine ${semaine()} · ${s.pendingChapterRecap ? `${fin} (${s.pendingChapterRecap.titre})` : 'bande anéantie'} · vainqueur ${vainqueur} · ${vivants()} vivants · ${((performance.now() - debut) / 1000).toFixed(0)} s · lieux : ${liste(lieux)} · or : ${liste(or)} · réserves : ${liste(reserves)}`);
    return { semaine: semaine(), gagnee, vainqueur };
  } finally {
    o.partie.fermer();
  }
}

if (import.meta.main) {
  reglerUnePreference(null, 'combat-cadence', 'auto');
  const graines = process.argv.length > 2 ? process.argv.slice(2).map(Number) : [1];
  const vecu: Vecu = { semaines: 0, rien: 0, batailles: 0, prises: 0, fouilles: 0, bourses: 0 };
  const parties = graines.flatMap((graine) => IDS_DES_BANDES.map((faction) => jouerLaCampagne(graine, faction, vecu)));
  const victoires = new Map<string, number>();
  for (const { vainqueur } of parties) victoires.set(vainqueur, (victoires.get(vainqueur) ?? 0) + 1);
  const precoces = parties.filter((p) => !p.gagnee && p.semaine < SEMAINE_PRECOCE).length;
  console.info(`[banc campagne] bilan de ${parties.length} · victoires : ${liste(victoires)} · semaines de fin : ${parties.map((p) => p.semaine).join(', ')} · défaites avant la semaine ${SEMAINE_PRECOCE} : ${precoces}`);
  const parSemaine = (n: number) => (n / vecu.semaines).toFixed(2);
  console.info(`[banc campagne] ${vecu.semaines} semaines de bande · par semaine : ${parSemaine(vecu.batailles)} batailles, ${parSemaine(vecu.prises)} prises, ${parSemaine(vecu.fouilles)} fouilles, ${parSemaine(vecu.bourses)} CO en bourse · semaines sans rien : ${(100 * vecu.rien / vecu.semaines).toFixed(0)} %`);
}
