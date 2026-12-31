import { reglerUnePreference } from '/tmp/wt-r/src/hote/preferences';
import { choisirSansJoueur } from '/tmp/wt-r/src/hote/rencontre';
import { jouerLeTourDeCampagne } from '/tmp/wt-r/src/hote/tour';
import { effectifDeLaCompagnie, toBrass, totalDesBourses, auCoffre } from '/tmp/wt-r/src/noyau';
import { RESUMEE } from '/tmp/wt-r/projets/malepierre/suites/resumee.testkit';
import { JEU as PLEIN } from '/tmp/wt-r/projets/malepierre/partie';
import { campagneSansJoueur } from '/tmp/wt-r/projets/malepierre/suites/bandes.testkit';
import { appendFileSync, writeFileSync } from 'node:fs';
reglerUnePreference(null, 'combat-cadence', 'auto');
const [g, sem, mode, sortie] = [Number(process.argv[2]), Number(process.argv[3]), process.argv[4], process.argv[5]!];
const JEU = mode === 'plein' ? PLEIN : RESUMEE.jeu;
const { o } = campagneSansJoueur(g, 'bande-de-mordheim');
const e = () => o.partie.etat() as any;
writeFileSync(sortie, '');
const bandes = () => e().compagnies.filter((c: any) => c.faction && !c.garde);
const photo = () => bandes().map((c: any) => ({ f: c.faction.id ?? c.faction, or: Math.round(toBrass(totalDesBourses(effectifDeLaCompagnie(e(), c.id) as any)) / 240), montures: e().possessions.filter((p: any) => p.nature === 'bete' && effectifDeLaCompagnie(e(), c.id).some((h: any) => h.id === p.ownerId)).map((p: any) => p.ref.id), eclats: auCoffre(c, 'malepierre-brute' as never), h: effectifDeLaCompagnie(e(), c.id).map((h: any) => ({ id: h.id, k: h.creatureId ?? h.planDeCarriere ?? h.career, n: h.careerLevel, xp: h.xp ?? 0, dep: h.xpSpent ?? h.xpDepense ?? null,  l: !!h.lieutenant, d: !!h.dead, m: h.mountId ? 1 : 0, it: (h.items ?? []).filter((i: any) => i.trappingId).map((i: any) => i.trappingId + (i.equipped ? '*' : '')), t: (h.talents ?? []).map((t: any) => t.id) })) }));
appendFileSync(sortie, JSON.stringify({ s: 0, ph: photo() }) + '\n');
for (let i = 0; i < sem; i++) {
  const n = e().tourDeCampagne!.numero, t = performance.now();
  const joue = jouerLeTourDeCampagne(o, JEU, { choisir: choisirSansJoueur });
  const f = e().faitsDuTour.filter((x: any) => x.fait.numero === n).map((x: any) => x.fait);
  appendFileSync(sortie, JSON.stringify({ s: n, ms: Math.round(performance.now() - t), nr: joue.rencontres.length, att: (() => { const a: any = o.partie.etat().fenetreEnCours ?? null; return a ? String(a) : null; })(), f, ph: photo() }) + '\n');
  if (!e().tourDeCampagne) break;
}
appendFileSync(sortie, 'fini\n');
process.exit(0);
