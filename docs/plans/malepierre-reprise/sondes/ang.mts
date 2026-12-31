import { reglerUnePreference } from '/tmp/wt-r/src/hote/preferences';
import { choisirSansJoueur } from '/tmp/wt-r/src/hote/rencontre';
import { jouerLeTourDeCampagne } from '/tmp/wt-r/src/hote/tour';
import { effectifDeLaCompagnie } from '/tmp/wt-r/src/noyau';
import { JEU } from '/tmp/wt-r/projets/malepierre/partie';
import { campagneSansJoueur } from '/tmp/wt-r/projets/malepierre/suites/bandes.testkit';
import { changer } from '/tmp/wt-r/src/noyau/bandesDeJoueurs.testkit';
import { traumaAvecConvalescence } from '/tmp/wt-r/src/engine/trauma';
import { pretAPasserDeNiveau } from '/tmp/wt-r/src/noyau/verdictsDInterlude/carriere';
import { soinAuCamp, aFaireAuCamp } from '/tmp/wt-r/src/noyau/affairesDuCamp';
import { ordreDeLIA } from '/tmp/wt-r/src/noyau/tourDeCampagne/forces';
reglerUnePreference(null, 'combat-cadence', 'auto');
const { o } = campagneSansJoueur(3, 'bande-de-mordheim');
const e = () => o.partie.etat() as any;
const miens = () => e().compagnies.filter((x: any) => !x.garde && x.pilotage && ['repurgateurs','clan-eshin','culte-des-possedes','mercenaires-de-marienburg','morts-vivants','soeurs-de-sigmar','peaux-vertes','bande-de-mordheim'].includes(x.faction));
const viv = (c: any) => (effectifDeLaCompagnie(e(), c.id) as any[]).filter((h) => !h.dead);
const dire = (q: string) => { console.log(q); for (const c of miens()) { const v = viv(c), t0 = performance.now(); const p = v.filter((h) => pretAPasserDeNiveau(e(), h)).length, s = v.filter((h) => soinAuCamp(e(), c.id, h)).length;
  console.log(' ', c.faction, v.length, 'prets', p, 'soins', s, 'reste', aFaireAuCamp(e(), c.id), 'ordre', JSON.stringify(ordreDeLIA(e(), c.id).ordre), 'rangs', v.map((h) => h.careerLevel ?? '-').join(''), 'crit', v.filter((h)=>h.traumas?.length).length, 'cor', v.map((h) => h.corruption?.current ?? h.corruption ?? 0).join('').slice(0, 20), Math.round(performance.now() - t0) + 'ms'); } };
dire('depart');
for (const c of miens()) for (const h of viv(c)) { h.xp = (h.xp ?? 0) + 900; }
const c0 = miens()[0]; viv(c0).slice(0, 3).forEach((h) => { h.traumas = [{ ...traumaAvecConvalescence('fracture-bras-majeure', 3, 'brasG', e().catalogue), regenerable: 'c1' }]; });
changer(o.partie, (s: any) => ({ compagnies: [...s.compagnies] }));
for (let i = 0; i < Number(process.argv[2]); i++) { const t = performance.now(); jouerLeTourDeCampagne(o, JEU, { choisir: choisirSansJoueur }); dire(`apres ${i + 1} ${Math.round(performance.now() - t)}ms`); }
process.exit(0);
