// Banc de la campagne de Mordheim (MyEdO/game#5215) : l'IA mène les huit bandes jusqu'à la fin de la campagne, une partie par
// graine donnée en argument (1 sans argument), la faction dont la partie lit les fins changeant à chaque graine. Chaque partie se joue
// dans son processus et écrit son journal d'équilibre (`journalDEquilibre.ts`) sous `dist/equilibre/` ; puis le bilan de tous les
// journaux (`equilibre.ts`). MyEdO/game#7875 ; MyEdO/game#8184
// Usage : npx tsx projets/malepierre/banc-campagne.ts 1 2 3 · sans rejouer : npx tsx projets/malepierre/equilibre.ts
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { reglerUnePreference } from '../../src/hote/preferences';
import { choisirSansJoueur } from '../../src/hote/rencontre';
import { jouerLeTourDeCampagne } from '../../src/hote/tour';
import { effectifDeLaCompagnie, PARTICIPANT_LOCAL } from '../../src/noyau';
import { setAiTrace } from '../../src/noyau/monde/ai/candidats';
import { bandesNotees, journalDEquilibre, lieuxDe } from './journalDEquilibre';
import { DOSSIER, ecrireLeBilan } from './equilibre';
import { IDS_DES_BANDES } from './livre';
import { JEU } from './partie';
import { campagneSansJoueur } from './suites/bandes.testkit';

/** Les semaines jouées au plus : Mittherbst tombe avant. */
const SEMAINES = 26;
/** Les parties jouées à la fois : chacune tient un cœur et près de 2 Go. */
const PARTIES_DE_FRONT = Math.max(1, Math.min(4, availableParallelism() - 1));

/** Joue la campagne de la graine `graine` et écrit son journal. */
function jouerLaCampagne(graine: number): void {
  const debut = performance.now();
  const faction = IDS_DES_BANDES[(graine - 1) % IDS_DES_BANDES.length];
  const journal = journalDEquilibre(join(DOSSIER, `campagne-${String(graine).padStart(3, '0')}.jsonl`));
  const { o, bande } = campagneSansJoueur(graine, faction);
  const etat = o.partie.etat;
  const vivants = () => effectifDeLaCompagnie(etat(), bande).some((h) => !h.dead);
  const semaine = () => etat().tourDeCampagne!.numero;
  journal.ecrire({ genre: 'depart', graine, faction, bandes: bandesNotees(etat()) });
  while (!etat().pendingChapterRecap && vivants() && semaine() <= SEMAINES) {
    const numero = semaine(), lundi = performance.now();
    journal.ouvrirLaSemaine(numero);
    const tour = jouerLeTourDeCampagne(o, JEU, { choisir: choisirSansJoueur, suivre: journal.suivre });
    journal.clore(tour, etat());
    journal.ecrire({ genre: 'semaine', semaine: numero, duree: Math.round(performance.now() - lundi), bandes: bandesNotees(etat()), faits: etat().faitsDuTour.flatMap(({ fait }) => (fait.numero === numero ? [fait] : [])) });
  }
  const s = etat();
  const fin = s.finsAtteintes[PARTICIPANT_LOCAL] ?? null;
  const gagnee = fin !== null && !s.campaignNarratif!.clotures.find((c) => c.id === fin)!.perdue;
  // Une fin perdue va à la rivale qui tient le plus de lieux.
  const vainqueur = gagnee ? faction : IDS_DES_BANDES.filter((f) => f !== faction).sort((a, b) => lieuxDe(s, b).length - lieuxDe(s, a).length)[0];
  journal.ecrire({ genre: 'fin', semaine: semaine() - 1, fin, gagnee, vainqueur, duree: Math.round(performance.now() - debut) });
  console.info(`[banc campagne] graine ${graine} · fins lues par ${faction} · semaine ${semaine() - 1} · ${fin ?? 'bande anéantie'} · vainqueur ${vainqueur} · ${((performance.now() - debut) / 60_000).toFixed(1)} min`);
  o.partie.fermer();
}

/** Joue chaque graine de `graines` dans son processus, `PARTIES_DE_FRONT` à la fois ; `false` si l'un échoue. */
async function jouerDeFront(graines: readonly string[]): Promise<boolean> {
  const file = [...graines];
  let sains = true;
  const tenir = async () => {
    for (let graine = file.shift(); graine; graine = file.shift()) {
      const code = await new Promise((rendre) => spawn(process.execPath, [...process.execArgv, process.argv[1], '--une', graine!], { stdio: 'inherit' }).on('exit', rendre));
      if (code !== 0) { sains = false; console.error(`[banc campagne] graine ${graine} : sortie ${code}`); }
    }
  };
  await Promise.all(Array.from({ length: Math.min(PARTIES_DE_FRONT, file.length) }, tenir));
  return sains;
}

const arguments_ = process.argv.slice(2);
if (arguments_[0] === '--une') {
  reglerUnePreference(null, 'combat-cadence', 'auto');
  setAiTrace(true);
  jouerLaCampagne(Number(arguments_[1]));
} else {
  const sains = await jouerDeFront(arguments_.length ? arguments_ : ['1']);
  ecrireLeBilan();
  if (!sains) process.exitCode = 1;
}
