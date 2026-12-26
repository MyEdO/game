import { pathToFileURL } from 'node:url'
const R='/home/user/game/.wt-camps/', S='/tmp/claude-0/-home-user/84268e88-ca1c-50df-a01f-cbf2ca43375e/scratchpad/sem/'
const { lancerSousLesPolices, pageServie } = await import(pathToFileURL(R+'scripts/recette/navigateur.mjs').href)
const nav=await lancerSousLesPolices(), e=[], J='.joueur-de-campagne:not([hidden])', f=process.argv[2]??'clan-eshin'
const p=await pageServie(nav,{sortie:R+'dist/malepierre',origine:'http://malepierre.recette',erreurs:e},[1150,960],{},'[data-piece="entrees"]'); p.setDefaultTimeout(8000)
const clic=(s)=>p.locator(s).first().click(), photo=(n)=>p.screenshot({path:`${S}${n}.png`})
try {
await clic('[data-piece="entrees"] [data-id="jouer"]'); await clic(`${J} [data-id="faction/${f}"]`); await clic(`${J} .fonder [data-id="choisir/${f}"]`)
await clic(`${J} [data-id^="recruter/chef-pret/"]:enabled`); await p.waitForTimeout(700); await photo('1-recrues')
for (let i=0;i<30 && await p.locator(`${J} [data-id^="engager/"]:not([aria-disabled="true"])`).count();i++){ const l=p.locator(`${J} [data-id^="engager/"]:not([aria-disabled="true"])`); await l.nth(i%await l.count()).click(); await p.waitForTimeout(100)}
await photo('2-recrues-fin')
await clic(`${J} [data-geste="commencer"]:enabled`); await p.locator('.gs-lieu').waitFor(); await p.waitForTimeout(900)
await p.keyboard.press('r');
let avant=''
for (let i=0;i<22;i++){ await p.waitForTimeout(800); await photo(`5-${String(i).padStart(2,'0')}`)
 const b=p.locator('button:visible:not([aria-disabled="true"]):not(:disabled)'); const t=(await b.allInnerTexts()).map(x=>x.replace(/\s+/g,' ').trim())
 console.log(i, t.filter(Boolean).slice(0,14).join(' ; ').slice(0,260))
 const j=t.findIndex(x=>/continuer|suivre|clore|^commencer|terminer|laisser passer|passer la semaine|valider|lancer|fin de|reprendre/i.test(x)); if(j<0){ if(t.join()===avant) break; avant=t.join(); await p.keyboard.press('Enter'); continue } await b.nth(j).click() }
} catch(x){ console.log(String(x).slice(0,300)); await photo('echec') }
console.log(e); await nav.close()
