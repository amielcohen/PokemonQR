import {Dex} from '@pkmn/dex';
import {Generations} from '@pkmn/data';
const gens = new Generations(Dex);
const gen = gens.get(1);
const STONES = {'Fire Stone':'fire_stone','Water Stone':'water_stone','Thunder Stone':'thunder_stone','Leaf Stone':'leaf_stone','Moon Stone':'moon_stone'};
const VERY_RARE = new Set([3,6,9,130,131,132,113,142,143,149]);
const NAMES = {'Nidoran-F':'Nidoran♀','Nidoran-M':'Nidoran♂','Farfetch’d':"Farfetch'd"};
const LEGENDARY = new Set([144,145,146,150,151]);
const species = [], evolutions = [];
for (let n = 1; n <= 151; n++) {
  const s = [...gen.species].find(x => x.num === n && !x.forme);
  let stage = 1, cur = s;
  while (cur.prevo) { const pv = gen.species.get(cur.prevo); if (!pv || pv.num > 151) break; stage++; cur = pv; }
  const hasEvo = (s.evos || []).some(e => { const x = gen.species.get(e); return x && x.num <= 151; });
  let rarity;
  if (LEGENDARY.has(n)) rarity = 'legendary';
  else if (VERY_RARE.has(n)) rarity = 'very_rare';
  else if (stage === 1 && !hasEvo) rarity = 'rare';
  else rarity = ['common','uncommon','rare'][stage - 1];
  const name = NAMES[s.name] || s.name;
  species.push({id: n, name, types: s.types.map(t => t.toLowerCase()), rarity});
  for (const evoName of (s.evos || [])) {
    const e = gen.species.get(evoName);
    if (!e || e.num > 151) continue;
    const full = Dex.species.get(evoName);
    let method, item = null;
    if (full.evoType === 'trade') method = 'trade';
    else if (full.evoType === 'useItem') { method = 'stone'; item = STONES[full.evoItem]; if (!item) throw new Error('unknown item '+full.evoItem+' for '+evoName); }
    else method = 'candy';
    evolutions.push({from: n, to: e.num, method, item});
  }
}
const items = [
  {id:'rare_candy', name:'Rare Candy', kind:'candy'},
  {id:'fire_stone', name:'Fire Stone', kind:'stone'},
  {id:'water_stone', name:'Water Stone', kind:'stone'},
  {id:'thunder_stone', name:'Thunder Stone', kind:'stone'},
  {id:'leaf_stone', name:'Leaf Stone', kind:'stone'},
  {id:'moon_stone', name:'Moon Stone', kind:'stone'},
];
const rarities = [
  {id:'common', points:1},{id:'uncommon', points:2},{id:'rare', points:5},{id:'very_rare', points:10},{id:'legendary', points:20},
];
process.stdout.write(JSON.stringify({version:1, rarityIsDraft:true, rarities, items, species, evolutions}, null, 1));
