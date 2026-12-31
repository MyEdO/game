/**
 * LES NOUVELLES QU'ON RACONTE (MyEdO/game#7917) : ce que les gens disent des derniers faits du tour de campagne
 * (`Jeu.faitsDuTour`) au nœud de dialogue qui le demande (`DialogueNode.nouvelles`), et ce qu'apprend qui les cherche (l'Effet `journal`). Des données : l'hôte les met en
 * phrases (`src/hote/nouvelles.ts`).
 */
import type { FaitDuTour, Nouvelle } from '../engine/journal';
import { idDeLieuSchema } from '../data/schemas/grammaire/lieu';
import type { SujetDeNouvelle } from '../data/schemas/grammaire/valeurs/enums';
import { employeurDuGroupe, positionDuGroupe } from './compagnies';
import type { Jeu } from './etat';
import { estUnSecret, nommeLUn, nommeUnLieuCache } from './journal';
import { contratsOuverts } from './lieuFlow';

/** Combien de tours un fait se raconte, et combien de faits dit une même personne. */
const TOURS = 3;
const PAR_PERSONNE = 2;

/** Ce dont parle le fait `f`, et l'id de ce qu'il change, qui n'a qu'une nouvelle ; `null` : il ne se raconte pas. PUR. */
function sujetDe(f: FaitDuTour): { sujet: SujetDeNouvelle; de: string } | null {
  switch (f.genre) {
    case 'prise': case 'refugies': return { sujet: 'places', de: f.lieu.id };
    case 'delit': return f.auteur ? null : { sujet: 'places', de: `${f.lieu.id}/${f.acte.id}` };
    case 'siege-d-une-place': return ['enfermee', 'liberee', 'affamee', 'dispersee', 'rendue'].includes(f.suite) ? { sujet: 'places', de: f.lieu.id } : null;
    case 'accord': return f.suite === 'conclu' || f.suite === 'trahi' ? { sujet: 'places', de: [f.par.id, f.envers.id].sort().join('/') } : null;
    case 'defection': return { sujet: 'places', de: f.chef };
    case 'politique': return { sujet: 'places', de: f.faction.id };
    case 'issue': return 'lieu' in f ? { sujet: 'places', de: f.lieu.id } : { sujet: 'routes', de: f.route.map((x) => x.id).sort().join('/') };
    case 'embuscade': return { sujet: 'routes', de: f.route.map((x) => x.id).sort().join('/') };
    case 'expedition-partie': case 'expedition-rentree': case 'expedition-perdue': return { sujet: 'routes', de: f.site.id };
    case 'contrat-offert': return { sujet: 'travail', de: f.contrat.id };
    case 'chasse': return ['pris', 'mort', 'perdu', 'fuite'].includes(f.issue) ? { sujet: 'travail', de: f.cible.id } : null;
    default: return null;
  }
}

/** Les nouvelles des sujets `sujets`, la plus récente d'abord, `combien` au plus : celles des derniers tours (`TOURS`), une par chose changée,
 *  sans secret (`estUnSecret`), ou, pour qui les cherche (`cherchees`), sans les seuls lieux cachés (`nommeUnLieuCache`) ni ce qu'un autre a déjà appris, sans ce qui s'est passé au lieu où l'on en parle, sans rien de ce qu'ont fait le groupe ou qui l'emploie, sans contrat pris depuis
 *  (`contratsOuverts`). PUR. */
export function nouvellesDuMonde(s: Jeu, sujets: readonly SujetDeNouvelle[], combien = PAR_PERSONNE, cherchees = false): Nouvelle[] {
  const numero = s.tourDeCampagne?.numero;
  if (numero === undefined) return [];
  const aNous = new Set<string>([s.compagnieDuGroupe, employeurDuGroupe(s)?.id, ...s.party.map((h) => h.id)].filter((id) => id !== undefined));
  const ici = positionDuGroupe(s)?.lieu;
  const apprises = new Set(cherchees ? s.journal.flatMap((e) => (e.sorte === 'nouvelles' ? e.faits.map((f) => JSON.stringify(f)) : [])) : []);
  const dites = new Set<string>();
  const nouvelles: Nouvelle[] = [];
  for (const { fait } of [...s.faitsDuTour].reverse()) {
    if (nouvelles.length === combien || fait.numero <= numero - TOURS) break;
    const dit = sujetDe(fait);
    if (!dit || !sujets.includes(dit.sujet) || dites.has(dit.de) || nommeLUn(fait, aNous) || (cherchees ? nommeUnLieuCache(s, fait) || apprises.has(JSON.stringify(fait)) : estUnSecret(s, fait))) continue;
    if ('lieu' in fait && fait.lieu.id === ici) continue;
    if (fait.genre === 'contrat-offert' && !contratsOuverts(s, idDeLieuSchema.parse(fait.lieu.id)).some((c) => c.offre.id === fait.contrat.id)) continue;
    dites.add(dit.de);
    nouvelles.push(fait as Nouvelle);
  }
  return nouvelles;
}
