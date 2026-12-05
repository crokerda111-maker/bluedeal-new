// Preserve real observations; never create a new checkedAt or re-check a seller here.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { mergeCatalogProducts } from '../../src/lib/catalogMerge.ts';
import { enrichCatalogProducts } from '../../src/lib/catalogEnrichment.ts';
import { latestPriceCheck, normalizeOfferSpecifications } from '../../src/lib/priceFreshness.ts';
import { observedPriceHistory } from '../../src/lib/priceHistory.ts';
import { applyObservation } from './apply-observation.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const read=async file=>JSON.parse(await readFile(path.join(root,file),'utf8'));
const write=async(file,data)=>{const text=JSON.stringify(data,null,2)+'\n';const old=await readFile(path.join(root,file),'utf8').catch(e=>e.code==='ENOENT'?'':Promise.reject(e));if(old.replace(/\r\n/g,'\n')!==text)await writeFile(path.join(root,file),text);};
const runAt=Date.now();
const meta=await read('src/content/prices/meta.json');
const catalog=await read('src/content/products/catalog.json');
const products=enrichCatalogProducts(mergeCatalogProducts(catalog.products,await read('src/content/products/reviewedFullPcs.json')),await read('src/content/products/growth-reviewed.json'));
const categories=(await read('src/content/priceSnapshot.schema.json')).categories;
const files=await Promise.all(categories.map(async category=>({file:`src/content/prices/${category}.json`,data:await read(`src/content/prices/${category}.json`)})));
let history;
try{history=await read('src/content/price-history.json');}catch(e){if(e.code!=='ENOENT')throw e;history={schemaVersion:1,observations:[]};}
const observed=new Map(history.observations.map(row=>[row.offerId+'|'+row.checkedAt,row]));
function remember(items){for(const item of items)if(item.checkedAt&&Number.isSafeInteger(item.price)&&item.price>0)observed.set(item.id+'|'+item.checkedAt,{offerId:item.id,checkedAt:item.checkedAt,price:item.price,shippingFee:item.shippingFee??null});}
files.forEach(({data})=>remember(data.items));
const argument=process.argv.indexOf('--observations');let applied=0, stockChecks=0;
if(argument>=0){
  const review=JSON.parse(await readFile(path.resolve(process.argv[argument+1]),'utf8'));
  const links=await read('src/content/outbound.generated.json');
  const owners=new Map(products.flatMap(product=>product.listings.map(listing=>[listing.id,product.id])));
  const seen=new Set();
  for(const row of review.rows.filter(row=>['confirmed','sold-out'].includes(row.state))){
    if(seen.has(row.offerId))throw new Error('Duplicate observed offer: '+row.offerId);
    seen.add(row.offerId);
    const file=files.find(file=>file.data.category===row.category);const item=file?.data.items.find(item=>item.id===row.offerId);
    const next=applyObservation(item,row,item?links[item.goCode]?.originalUrl:undefined,owners.get(row.offerId),runAt);
    Object.assign(item,next);
    // applyObservation removes unverified benefit fields from its returned copy.
    for(const key of Object.keys(item))if(!(key in next))delete item[key];
    if(row.state==='confirmed')applied++;else stockChecks++;
  }
}
files.forEach(({data})=>remember(data.items));
history.observations=[...observed.values()].sort((a,b)=>a.offerId.localeCompare(b.offerId)||Date.parse(a.checkedAt)-Date.parse(b.checkedAt));
const all=files.flatMap(entry=>entry.data.items);
// Rebuilding a published snapshot must preserve the price windows as of its recorded time.
const recordedTimes=[meta.generatedAt,meta.updatedAt,latestPriceCheck(all),...files.map(entry=>entry.data.generatedAt)]
  .map(value=>Date.parse(value)).filter(Number.isFinite);
const referenceAt=argument>=0||!recordedTimes.length?runAt:Math.max(...recordedTimes);
const generatedAt=new Date(referenceAt).toISOString();
for(const entry of files){
  const items=normalizeOfferSpecifications(entry.data.items,products).map(item=>({...item,...observedPriceHistory(item,history.observations,referenceAt)}));
  const next={...entry.data,updatedAt:latestPriceCheck(items),items};
  if(JSON.stringify(next)!==JSON.stringify(await read(entry.file)))next.generatedAt=generatedAt;
  entry.data=next;await write(entry.file,next);
}
const nextMeta={...meta,updatedAt:latestPriceCheck(all),note:`판매처 가격 기록 ${all.length}건 · 상품별 실제 확인 시각 기준입니다.`};
if(JSON.stringify(nextMeta)!==JSON.stringify(meta)||applied)nextMeta.generatedAt=generatedAt;
await write('src/content/prices/meta.json',nextMeta);
await write('src/content/price-history.json',history);
console.log(JSON.stringify({products:products.length,offers:all.length,appliedRealObservations:applied,appliedStockChecks:stockChecks,retainedObservations:history.observations.length,latestCheckedAt:nextMeta.updatedAt}));
