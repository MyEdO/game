import { entrerDansLesRuines } from '../../projets/malepierre/bataille';
import { PROFILS } from '../../projets/malepierre/contenu';
import { IDS_DES_BANDES, type Bande } from '../../projets/malepierre/livre';
import { JEU, leverLaBandeAdverse, RICHESSE_DU_BANC } from '../../projets/malepierre/partie';
import { jouerLeCombat, type IssueDuCombat } from '../../src/hote/combat';
import { jouerLeJeu, refusDesResultats, type PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { nouvellesEntrees, ouvrirAuGroupe } from '../../src/hote/partie';
import { choisirSansJoueur, jouerLesGestesAttendus } from '../../src/hote/rencontre';
import { NOM_DE_VERBE } from '../../src/hote/verbes.generated';
import { tableTotale } from '../../src/lib/tableTotale';
import {
  carriereSousLEdition,
  effectifDeLaCompagnie,
  engagementDeLaRecrue,
  hashSeed,
  levelsForCareer,
  type AdversaireDuCombat,
  type Combatant,
  type Id,
  type Livre,
  type RecrueDuProfil,
} from '../../src/noyau';

type Recrue = RecrueDuProfil<Livre>;
const reference = (r: Recrue): string => 'fiche' in r ? r.fiche.ref : r.plan ?? r.carriere;
const recrues = (bande: Bande) => PROFILS[`recrues-${bande}`].recrues;

export function catalogueDesBandes(): Record<string, string[]> {
  return tableTotale(IDS_DES_BANDES, (bande) => recrues(bande).map(reference));
}

function selection(texte: string, rangCommun?: number) {
  const [id, liste, suite] = texte.split(':');
  const bande = IDS_DES_BANDES.find((b) => b === id);
  if (!bande) throw new Error(`Bande inconnue : « ${id} ».`);
  if (!liste || suite !== undefined) throw new Error(`Composition attendue : ${bande}:recrue,recrue…`);
  const disponibles = [...recrues(bande)];
  const troupe = liste.split(',').map((demande) => {
    const [ref, valeur, reste] = demande.split('@');
    if (reste !== undefined || (valeur !== undefined && !/^[1-9]\d*$/.test(valeur))) throw new Error(`Rang invalide : ${demande}.`);
    if (!ref) throw new Error(`Référence de recrue vide dans ${bande}.`);
    const rang = disponibles.findIndex((r) => reference(r) === ref);
    if (rang < 0) throw new Error(`Recrue inconnue ou en surnombre dans ${bande} : ${ref}.`);
    const recrue = disponibles.splice(rang, 1)[0];
    if ('fiche' in recrue && valeur !== undefined) throw new Error(`Aucun rang de carrière pour la fiche ${ref}.`);
    const niveau = 'fiche' in recrue ? undefined : valeur === undefined ? rangCommun : Number(valeur);
    return { recrue, niveau };
  });
  return { bande, troupe };
}

function lever(o: PartieDeLHote, compagnie: AdversaireDuCombat['compagnie'], { bande, troupe }: ReturnType<typeof selection>): AdversaireDuCombat {
  const { partie } = o;
  const faction = bande as Id<'faction'>;
  const effectif = () => effectifDeLaCompagnie(partie.etat(), compagnie);
  for (const [i, choix] of troupe.entries()) {
    const { niveau } = choix;
    let { recrue } = choix;
    if (niveau !== undefined && !('fiche' in recrue)) {
      const { catalogue } = partie.etat();
      const carriere = carriereSousLEdition(recrue.carriere, catalogue) ?? recrue.carriere;
      const rangs = levelsForCareer(carriere, catalogue).map((l) => l.niveau);
      if (!rangs.includes(niveau)) throw new Error(`Rang ${niveau} impossible pour ${reference(recrue)} (rangs : ${rangs.join(', ')}).`);
      recrue = 'budget' in recrue ? { ...recrue, budget: { ...recrue.budget, naissance: niveau, px: 0 } } : { ...recrue, niveau };
    }
    const graine = hashSeed(`recrue/${partie.etat().suiteDesBrouillons.graine}/${compagnie}/${i}`);
    const engagement = partie.leverUneRecrue(() => engagementDeLaRecrue(partie, partie.etat(), recrue, graine, faction), compagnie);
    if (!engagement) throw new Error(`Levée impossible : ${reference(recrue)}.`);
    const { resultats } = jouerLeJeu(o, { type: NOM_DE_VERBE.recruterLeHeros, args: [engagement, compagnie] }, null);
    jouerLesGestesAttendus(o, [], { choisir: choisirSansJoueur, ecouter: (r) => resultats.push(r) }, () => null);
    const refus = refusDesResultats(o, resultats);
    if (refus || effectif().length !== i + 1) throw new Error(`Recrutement refusé : ${reference(recrue)}. ${refus ?? ''}`);
    if (niveau !== undefined && effectif()[i].careerLevel !== niveau) throw new Error(`Rang ${niveau} non atteint par ${reference(recrue)}.`);
  }
  return { compagnie, membres: effectif().map((h) => h.id) };
}

function aLEntree(h: Combatant) {
  return {
    id: h.id, ref: h.creatureId ?? h.planDeCarriere ?? h.career, rang: h.careerLevel ?? null,
    sorts: [...(h.spells ?? [])], equipement: (h.items ?? []).flatMap((i) => (i.equipped || h.weapons.some((arme) => arme.uid === i.uid)) && i.trappingId ? [i.trappingId] : []),
  };
}

interface Bataille {
  combat: IssueDuCombat;
  effectifs: { groupe: ReturnType<typeof aLEntree>[]; ennemis: ReturnType<typeof aLEntree>[] };
}

export function simulerBataille(groupe: string, ennemis: string, graine: number, rang?: number, projection?: AbortSignal): Bataille {
  if (rang !== undefined && (!Number.isSafeInteger(rang) || rang < 1)) throw new Error(`Rang invalide : ${rang}.`);
  if (!Number.isSafeInteger(graine)) throw new Error(`Graine invalide : ${graine}.`);
  const allies = selection(groupe, rang), adversaires = selection(ennemis, rang);
  const entrees = nouvellesEntrees({ graine, regles: JEU.composition.regles, cadence: 'auto', desFixes: false });
  const o = { ...ouvrirAuGroupe(entrees, { ...JEU, richesseDeDepartDeCompagnie: RICHESSE_DU_BANC }, () => {}), lignes: 0, jour: null };
  let enLecture = false;
  try {
    lever(o, o.partie.etat().compagnieDuGroupe, allies);
    const { compagnie } = leverLaBandeAdverse(o, 0);
    const adverse = lever(o, compagnie, adversaires);
    const s = o.partie.etat();
    const effectifs = { groupe: s.party.map(aLEntree), ennemis: effectifDeLaCompagnie(s, compagnie).map(aLEntree) };
    const combat = jouerLeCombat(o, [entrerDansLesRuines(o, adverse)], { vue: 'spectateur' });
    if (projection && !projection.aborted) {
      projection.addEventListener('abort', () => o.partie.fermer(), { once: true });
      enLecture = true;
    }
    return { combat, effectifs };
  } finally {
    if (!enLecture) o.partie.fermer();
  }
}

export function bilanDeBataille({ combat: { issue, pas }, effectifs }: Bataille) {
  const coups = pas.flatMap((p) => p.coups);
  return { issue, effectifs, rounds: pas[pas.length - 1]?.round ?? 0, coups: coups.length, sorts: [...new Set(coups.flatMap((c) => c.sort ? [c.sort] : []))] };
}
