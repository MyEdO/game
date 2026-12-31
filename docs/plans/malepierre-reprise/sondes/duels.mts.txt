import { reglerUnePreference } from '/tmp/wt-r/src/hote/preferences';
import { choisirSansJoueur } from '/tmp/wt-r/src/hote/rencontre';
import { effectifDeLaCompagnie, toBrass, totalDesBourses } from '/tmp/wt-r/src/noyau';
import { livrerBataille } from '/tmp/wt-r/projets/malepierre/bataille';
import { campagneSansJoueur, sauver, recharger } from '/tmp/wt-r/projets/malepierre/suites/bandes.testkit';
import { changer } from '/tmp/wt-r/src/noyau/bandesDeJoueurs.testkit';
import { appendFileSync } from 'node:fs';
reglerUnePreference(null, 'combat-cadence', 'auto');
const F = ['bande-de-mordheim','mercenaires-de-marienburg','repurgateurs','soeurs-de-sigmar','clan-eshin','culte-des-possedes','morts-vivants','peaux-vertes'];
const [g, sortie, seules] = [Number(process.argv[2]), process.argv[3]!, process.argv[4]?.split(',')];
for (let i = 0; i < 8; i++) {
  if (seules && !seules.includes(F[i]!)) continue;
  const { o: o0 } = campagneSansJoueur(g, 'bande-de-mordheim'); const save = sauver(o0, '2026-12-30T00:00:00.000Z'); o0.partie.fermer();
  for (let j = 0; j < 8; j++) { if (process.env.CONTRE && F[j] !== process.env.CONTRE) continue; if (j === i || (!seules && j < i)) continue;
    const o: any = recharger(structuredClone(save)), e = () => o.partie.etat() as any;
    const de = (f: any) => e().compagnies.find((c: any) => c.faction && (c.faction.id ?? c.faction) === f && !c.garde && c.reserve.length).id; const A = de(F[i]), B = de(F[j]);
    changer(o.partie, (x: any) => ({ party: x.compagnies.find((c: any) => c.id === A).reserve.map((m: any) => m.heros), compagnieDuGroupe: A, compagnies: x.compagnies.map((c: any) => (c.id === B ? { ...c, position: x.compagnies.find((y: any) => y.id === A).position } : c.id === A ? { ...c, reserve: [], pilotage: undefined } : c)) }));
    const ids = (c: string) => effectifDeLaCompagnie(e(), c).filter((h: any) => !h.dead).map((h: any) => h.id);
    const a = ids(A), b = ids(B), t = performance.now();
    try {
      const r: any = livrerBataille(o, { compagnie: B, membres: b } as any, { choisir: choisirSansJoueur } as any);
      (globalThis as any).R = r;
      appendFileSync(sortie, JSON.stringify({ a: F[i], b: F[j], na: a.length, nb: b.length, issue: r.issue, resteA: ids(A).length, resteB: ids(B).length, ms: Math.round(performance.now() - t), pas: r.pas?.length }) + '\n');
    } catch (x: any) { appendFileSync(sortie, JSON.stringify({ a: F[i], b: F[j], err: String(x.message).slice(0, 200) }) + '\n'); }
    if (process.env.DIT) for (const p of (globalThis as any).R?.pas ?? []) for (const l of p.lignes ?? p.ligne ?? [p]) { const x = l as any, G: any = globalThis as any; G.vues ??= new Set(); const txt = (v: any): string => typeof v === 'string' ? v : Array.isArray(v) ? v.map(txt).join(' ') : v && typeof v === 'object' ? [v.nom, v.texte, v.lignes, v.elements, v.contenu].filter(Boolean).map(txt).join(' ') : ''; for (const j of [x['journal.lignes']].flat(3)) { if (!j) continue; const k = JSON.stringify(j.id ?? j); if (G.vues.has(k)) continue; G.vues.add(k); console.log('R' + x.round, txt(j).slice(0, 260)); } }
    o.partie.fermer();
  }
}
appendFileSync(sortie, 'fini\n'); process.exit(0);
