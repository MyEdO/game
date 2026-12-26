import { pathToFileURL } from 'node:url'
import { writeFileSync } from 'node:fs'
const R='/home/user/game/.wt-camps/', S='/tmp/claude-0/-home-user/84268e88-ca1c-50df-a01f-cbf2ca43375e/scratchpad/sem/'
const { lancerSousLesPolices, pageServie } = await import(pathToFileURL(R+'scripts/recette/navigateur.mjs').href)
const nav=await lancerSousLesPolices(), e=[], J='.joueur-de-campagne:not([hidden])', f=process.argv[2]??'clan-eshin'
const p=await pageServie(nav,{sortie:R+'dist/malepierre',origine:'http://malepierre.recette',erreurs:e},[1150,960],{},'[data-piece="entrees"]'); p.setDefaultTimeout(6000)
const clic=(s)=>p.locator(s).first().click(), photo=(n)=>p.screenshot({path:`${S}${n}.png`})
let n=0
try {
await clic('[data-piece="entrees"] [data-id="jouer"]'); await clic(`${J} [data-id="faction/${f}"]`); await clic(`${J} .fonder [data-id="choisir/${f}"]`)
await clic(`${J} [data-id^="recruter/chef-pret/"]:enabled`); await p.waitForTimeout(500)
for (let i=0;i<30 && await p.locator(`${J} [data-id^="engager/"]:not([aria-disabled="true"])`).count();i++){ const l=p.locator(`${J} [data-id^="engager/"]:not([aria-disabled="true"])`); await l.nth(i%await l.count()).click(); await p.waitForTimeout(80)}
await clic(`${J} [data-geste="commencer"]:enabled`); await p.locator('.gs-lieu').waitFor(); await p.waitForTimeout(900)

const JOUEUR=J
const PASSER = `${J} .combat :is(.chrome-du-combat, .attente-du-tour) #fin [data-jeu]`
const suite=`${J} .vue [data-jeu*='"attaquer"']:not(.armee):visible, ${J} .vue :is([data-zone], [data-place]) .plaque.armee:not(.carte)[data-jeu]:not([data-jeu*='"jetRegler"']):not([data-jeu*='"attaquer"']):enabled:visible, ${J} .vue [data-jeu*="jetValider"]:enabled:visible, ${J} .vue [data-jeu*="jetLancer"]:enabled:visible, ${J} .vue [data-jeu*="fenetreValider"]:enabled:visible, ${J} .vue [data-place^="fenetre/carte-"] [data-jeu][aria-pressed="false"]:not(.armee):not([data-jeu*='"laisserPasser"'],[data-jeu*='"alliance']):enabled:visible`
const ou=()=>p.locator(`${J} .combat`).isVisible()
const fin=Date.now()+ +(process.env.DUREE??60)*1000
while(Date.now()<fin && !await ou()){
 const b=p.locator(suite).first(); if(await b.count()){ await b.click({timeout:1500}).catch(async (x)=>{ if(process.env.V) console.log('RATE', String(x).split('\n').slice(0,14).join(' | ').slice(0,900)) }); await p.waitForTimeout(150); if(process.env.V) console.log(await b.getAttribute('data-jeu').catch(()=>'-'), '=>', await p.evaluate(()=>[...document.querySelectorAll('[class*=refus],[role=alert],[role=status]')].map(e=>e.innerText).join('/')), await p.evaluate(()=>[...document.querySelectorAll('.vue button[data-jeu]')].map(b=>b.className+'|'+b.innerText+'|'+b.dataset.jeu.slice(0,90)).join(' ## ')).then(s=>s.slice(0,600))); continue }
 const v=p.locator(`${J} .gs-sortie[data-partir]`); if(await v.count()){ if(!await v.first().isVisible()){await p.waitForTimeout(200);continue} const k=Math.floor(Date.now()/7)%await v.count(); await v.nth(k).click({timeout:1500}).catch(()=>{}); await p.waitForTimeout(700); continue }
 const l=p.locator(`${J} [data-repartir]:visible`); if(await l.count()) await l.first().click({timeout:1500}).catch(()=>{}); else await p.waitForTimeout(150) }
console.log('combat', await ou())
if(!await ou()) await photo('c-pas-de-combat')
let vu=new Set()
while(Date.now()<Date.now()+1 && Date.now()<fin+200000 && await ou() && n<16){
 const cle=await p.evaluate(()=>[document.querySelector('.main #jet .titre, .main #jet .ruban')?.innerText, document.querySelector('.attente-du-tour #actif-nom')?.innerText, document.querySelector('.main #barre')?1:0].join('|'))
 if(!vu.has(cle)){ vu.add(cle); await p.waitForTimeout(900); await photo(`c-${String(n).padStart(2,'0')}`); writeFileSync(`${S}c-${String(n++).padStart(2,'0')}.html`, await p.evaluate(()=>document.documentElement.outerHTML)); console.log(n-1,cle.replace(/\n/g,' ')) }
 const b=p.locator(`${J} .main [data-zone="fenetre.gestes"] .plaque.armee[data-jeu], ${J} .main .ecran-plein :is(#fin, [data-piece="issue"]) [data-jeu], ${J} .main #jet [data-place^="fenetre/carte-"] [data-jeu], ${J} .main #fin [data-jeu]`).first()
 if(await b.count()) await b.click({timeout:1200}).catch(()=>{}); await p.waitForTimeout(250)
}
} catch(x){ console.log(String(x).slice(0,300)); await photo('echec') }
console.log(e); await nav.close()
