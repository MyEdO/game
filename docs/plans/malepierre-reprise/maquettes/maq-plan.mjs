import { pageServie as servie } from '/home/user/game/scripts/recette/navigateur.mjs'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
const { chromium } = createRequire('/home/user/game/x.js')('playwright')
const [,, dossier, larg='1280', haut='720', quoi='plan,auto,troupe,marchand'] = process.argv, tel=+larg<900?'tel-':''
const nav = await chromium.launch({executablePath:'/opt/pw-browsers/chromium'}); const erreurs=[]
const J='.joueur-de-campagne:not([hidden])'
const p=await servie({newContext:(o)=>nav.newContext(+larg<900?{...o,hasTouch:true,isMobile:true}:o)},{sortie:'/tmp/d-rec',origine:'http://malepierre.recette',erreurs,densite:2,avant:(c)=>c.addInitScript((g)=>{let n=g;Math.random=()=>(n=n*16807%2147483647)/2147483647},7919)},[+larg,+haut],JSON.parse(readFileSync('/tmp/r/etat-plan.json','utf8')),'[data-piece="entrees"]')
p.setDefaultTimeout(20000)
try {
await p.locator('[data-piece="entrees"] [data-id="continuer"]').first().click(); await p.waitForTimeout(1500)
const compris=async()=>{ for(let i=0;i<9;i++){ const g=p.locator('.gs-guide:not([hidden]) [data-guide="compris"]:visible'); if(!(await g.count())) break; await g.first().click().catch(()=>{}); await p.waitForTimeout(250) } }
await compris(); await p.locator('.gs-au-pied button:visible').first().click(); await p.waitForTimeout(700); await compris()
await p.locator('.gs-onglets button:visible').nth(1).click(); await p.waitForTimeout(500)
await p.evaluate(()=>{ const page=document.querySelector('.gs-ecran.gs-fiche'); const ic={}; for(const b of page.querySelectorAll('.gs-page .gs-tuile')){ const i=b.querySelector('svg,.objet-peint'); if(i) ic[b.querySelector('b').textContent.trim()]=i.outerHTML }
 window.IC=ic; window.RONDS=[...page.querySelectorAll('.gs-file button .gs-rond')].map((e)=>e.outerHTML); window.PIECES=page.innerHTML.match(/<[^>]*class="[^"]*(piece|monnaie)[^>]*>/g)?.slice(0,6); window.BOURSE=page.querySelector('.gs-en-tete')?.innerHTML })
console.log(await p.evaluate(()=>JSON.stringify([Object.keys(IC),RONDS.length,PIECES,BOURSE?.replace(/<svg.*?<\/svg>/gs,'<svg/>').slice(0,900)])))
for(const q of quoi.split(',')){ await p.evaluate((i)=>{window.ICO=i},JSON.parse(readFileSync('/tmp/r/ico.json','utf8'))); await p.evaluate(readFileSync(new URL('./maq-plan-page.js',import.meta.url),'utf8')); await p.evaluate((x)=>window.MAQ(x),q); await p.waitForTimeout(400); await p.screenshot({path:`${dossier}/${tel}${q}.png`,timeout:60000}) }
} catch(e){console.log(String(e).slice(0,400)); await p.screenshot({path:`${dossier}/rate.png`}).catch(()=>{})} finally { await nav.close() }
