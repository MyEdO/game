/** LE BANC DE LA CONCESSION : quatre héros la fondent et y bâtissent sans joueur, sous des graines, l'un des deux groupes à demeure, l'autre
 *  parti une semaine sur trois. Commande : `npm run lustrie:concession -- --graines <n> --mois <n>`. MyEdO/game#7026 */
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, workerData } from 'node:worker_threads';
import { enScene } from '../../src/hote/enScene';
import { ouvrirLaPartieJoueur } from '../../src/hote/joueurDeCampagne';
import type { PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { choisirSansJoueur, jouerLesGestesAttendus } from '../../src/hote/rencontre';
import { jouerLeTourDeCampagne } from '../../src/hote/tour';
import { NOM_DE_VERBE } from '../../src/hote/verbes.generated';
import { domainesEnVue, fenetreDuJeu, flowFromEffects, idDeLieuSchema, isOutOfAction, paquetDuJeu, precisionsDuParticipant, toDate } from '../../src/noyau';
import { enFils } from './enFils';
import { contenu, partie } from './skeggi';

type Tache = { graine: number; mois: number; repart: boolean };
/** Le relevé d'une partie : ses ruines annoncées, toutes levées au prix d'une semaine, les structures debout à chaque fin de mois, le mois du Capitole, celui où la bande entière est tombée. */
export interface ReleveDeLaConcession { graine: number; repart: boolean; ruines: number; structures: number[]; capitole: number | null; valides: number; perdue: number | null }

const PAQUET = paquetDuJeu(contenu.campagnes[0]);
const ICI = idDeLieuSchema.parse('la-concession'), PORT = idDeLieuSchema.parse('swamp-town'), TEMPLE = idDeLieuSchema.parse('temple-du-fleuve');
/** Ce que le meneur bâtit dès que le lieu le permet, le premier offert l'emportant ; une ferme quand la colonie ne nourrit plus rien de neuf. */
const CHANTIERS = ['capitole', 'port-de-colonie', 'monument', 'lieu-de-divertissement'] as const;

/** Les compagnons que le meneur prend avec lui : ils partagent, sans gages. */
const COMPAGNONS = ['jost', 'otto', 'berta'] as const;

type Effets = NonNullable<Parameters<typeof flowFromEffects>[0]>;

/** Joue la partie de `tache`, quatre héros prêts au départ, jusqu'à sa `mois`-ième fin de mois. */
export function mesurerLaConcession({ graine, mois, repart }: Tache): ReleveDeLaConcession {
  const j = ouvrirLaPartieJoueur(partie, { depart: PAQUET.worldMap!.places[0].id, graine });
  const { o } = j, s = () => o.partie.etat();
  const jouer = (...effets: Effets) => { o.partie.jouerLeFlowDeScene({ flow: flowFromEffects(effets) }); auRepos(o); };
  const allerA = (id: typeof ICI) => jouer({ type: 'ops', on: 'groupe', ops: [{ op: 'deplacerCompagnie', vers: { lieu: { id } } }] });
  const entrer = (scene: string) => void o.partie.entrer({ scene: PAQUET.scenes.find((x) => x.id === scene)! });
  const reponses = () => enScene(s())?.conversation?.reponses.map((x) => x.id) ?? [];
  const repondre = (id: string) => { o.partie.envoyer({ type: NOM_DE_VERBE.fenetreChoisir, args: ['dialogue', 'reponse', id] }); auRepos(o); };
  const colonie = () => domainesEnVue(s()).find((d) => d.id === ICI)!;
  try {
    j.prendre(partie.prets[0].id, null);
    j.commencer(() => {});
    for (const id of COMPAGNONS) {
      entrer(PAQUET.scenes.find((x) => x.entities?.some((e) => e.id === id))!.id);
      jouer({ type: 'engagerAGages', personne: { entite: { id }, sansGages: true } });
    }
    jouer({ type: 'ops', on: 'groupe', ops: [{ op: 'money', montant: { brass: 9600 } }] });
    allerA(PORT);
    entrer('swamp-town-place');
    jouer({ type: 'startDialogue', dialogue: { id: 'griet' } });
    for (const reponse of ['r3', 'r1']) repondre(reponse);
    for (let dites = reponses(); dites.length; dites = reponses()) repondre(dites[dites.length - 1]);
    allerA(ICI);
    const releve: ReleveDeLaConcession = { graine, repart, ruines: 0, structures: [], capitole: null, valides: 0, perdue: null };
    const bati = (id: string) => s().worldMap!.places.find((p) => p.id === ICI)!.services?.some((x) => x.kind.id === id) ?? false;
    let moisCourant = toDate(s().gameTime).mois?.index;
    for (let semaine = 0; releve.structures.length < mois; semaine++) {
      if (s().ruinesAnnoncees[ICI]) {
        releve.ruines++;
        allerA(TEMPLE);
        jouer({ type: 'leverLaRuine', lieu: { id: ICI } });
      } else if (repart && semaine % 3 === 2) allerA(PORT);
      else allerA(ICI);
      const { ici, colonie: vue } = colonie();
      const chantiers = !ici ? [] : vue!.ravitaillement < 1 ? ['ferme'] : CHANTIERS.filter((id) => !bati(id));
      passerLaSemaine(o, chantiers);
      o.partie.envoyer({ type: NOM_DE_VERBE.ouvrirLeLieu, args: [] });
      try {
        jouerLeTourDeCampagne(o, contenu, { choisir });
      } catch (e) {
        if (fenetreDuJeu(s())?.cle !== 'aneantissement') throw e;
        return { ...releve, perdue: releve.structures.length + 1 };
      }
      o.partie.envoyer({ type: NOM_DE_VERBE.fenetreFermer, args: ['ecranDuLieu'] });
      if (bati('capitole')) releve.capitole ??= releve.structures.length + 1;
      const m = toDate(s().gameTime).mois?.index;
      if (m === undefined || m === moisCourant) continue;
      moisCourant = m;
      releve.structures.push(s().worldMap!.places.find((p) => p.id === ICI)!.services?.length ?? 0);
    }
    return { ...releve, valides: s().party.filter((h) => !isOutOfAction(h, s().catalogue)).length };
  } finally {
    o.partie.fermer();
  }
}

/** Ce qu'un joueur absent répond : son Destin dépensé contre la mort, sinon le choix sans joueur. */
const choisir: typeof choisirSansJoueur = (f, s) => (f.cle === 'destin'
  ? { type: NOM_DE_VERBE.fenetreChoisir, args: ['destin', 'issue', s.pendingFateSave?.source === 'avantLesDegats' ? 'eviter' : 'survivre'] }
  : choisirSansJoueur(f, s));

/** Les fenêtres de `o` jouées sans joueur, jusqu'à l'interlude ou au repos. */
const auRepos = (o: PartieDeLHote): void => void jouerLesGestesAttendus(o, [], { choisir }, (e) => {
  const f = fenetreDuJeu(e);
  return !f || f.cle === 'interlude' ? true : null;
});

/** La semaine de la bande à l'interlude, son meneur au premier des `chantiers` qui s'ouvre à lui, chacun des autres à la hache s'il est chez lui. */
function passerLaSemaine(o: PartieDeLHote, chantiers: readonly string[]): void {
  const s = () => o.partie.etat();
  const valider = () => { o.partie.envoyer({ type: NOM_DE_VERBE.fenetreValider, args: ['interlude'] }); auRepos(o); };
  o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'interlude', semaines: 1 }]) });
  auRepos(o);
  if (s().interlude?.phase === 'achats') valider();
  s().party.forEach(({ id }, rang) => {
    if (!s().interlude?.perHero[id]?.left) return;
    const choisir = (axe: string, valeur: unknown) => { o.partie.envoyer({ type: NOM_DE_VERBE.fenetreChoisir, args: ['interlude', axe, valeur, id] } as never); };
    const choix = () => precisionsDuParticipant(s(), id).choix;
    const pret = () => { const { pratiquer } = precisionsDuParticipant(s(), id); return pratiquer !== null && !pratiquer.refus; };
    if (!rang && chantiers.length) {
      choisir('activite', 'construction');
      const offerts = choix().find((c) => c.axe === 'batiment')?.valeurs.flatMap((v) => (v.refus ? [] : [v.geste.args[2]])) ?? [];
      const chantier = chantiers.find((x) => offerts.includes(x));
      if (chantier) {
        choisir('batiment', chantier);
        const libre = () => choix().filter((c) => !c.valeurs.some((v) => v.choisie)).flatMap((c) => c.valeurs).find((v) => !v.refus);
        for (let v = libre(); v; v = libre()) o.partie.envoyer({ type: v.geste.verbe, args: v.geste.args } as never);
      }
    }
    if (!pret()) choisir('activite', 'deforestation');
    if (!pret()) return;
    choisir('pratiquer', true);
    auRepos(o);
  });
  while (s().interlude) valider();
}

if (import.meta.main && !isMainThread) parentPort!.postMessage(mesurerLaConcession(workerData as Tache));
else if (import.meta.main) {
  const { values } = parseArgs({ options: { graines: { type: 'string', default: '20' }, mois: { type: 'string', default: '10' } } });
  const graines = Number(values.graines), mois = Number(values.mois);
  if (![graines, mois].every((n) => Number.isSafeInteger(n) && n > 0)) throw new Error('graines et mois : des entiers positifs attendus');
  const releves = await enFils<Tache, ReleveDeLaConcession>(import.meta.url, [false, true].flatMap((repart) => Array.from({ length: graines }, (_, i) => ({ graine: i + 1, mois, repart }))));
  for (const r of releves) console.log(JSON.stringify(r));
  console.log(`\n${graines} graines, ${mois} mois\n\n| Groupe | Parties où une ruine s’annonce | Ruines annoncées par partie | Structures debout à la fin | Parties au Capitole | Mois du Capitole | Bandes tombées |\n|---|---|---|---|---|---|---|`);
  for (const repart of [false, true]) {
    const lus = releves.filter((r) => r.repart === repart);
    const moyenne = (ns: number[]) => (ns.length ? (ns.reduce((a, b) => a + b, 0) / ns.length).toFixed(1) : '—');
    const capitoles = lus.flatMap((r) => r.capitole ?? []);
    console.log(`| ${repart ? 'parti une semaine sur trois' : 'à demeure'} | ${lus.filter((r) => r.ruines).length}/${graines} | ${moyenne(lus.map((r) => r.ruines))} | ${moyenne(lus.flatMap((r) => r.structures[mois - 1] ?? []))} | ${capitoles.length}/${graines} | ${moyenne(capitoles)} | ${lus.filter((r) => r.perdue !== null).length} |`);
  }
}
