# Poly Train

Browserový low-poly svět s procedurálně generovanou krajinou a železnicí. Projekt je ve fázi raného prototypu.

## Milestone 1 – první scéna

- Three.js + TypeScript + Vite
- procedurální výška terénu kombinující několik vrstev šumu
- instancovaná vegetace, řeka, trať a jednoduchá lokomotiva
- orbit kamera s otáčením, přiblížením a posunem

## Milestone 2 – streamovaný svět

- načítání chunků podle polohy kamery v rozsahu 7 × 7 chunků
- tři úrovně detailů terénu (32 / 16 / 8 segmentů)
- hustota vegetace přizpůsobená vzdálenosti
- generování nejvýše dvou nových chunků za snímek, aby se omezily záseky
- odstraňování vzdálených chunků a uvolňování jejich GPU prostředků
- terénní okrajové stěny pro omezení viditelných spár mezi LOD úrovněmi

## Biomy – základní rozvrstvení

- deterministické zóny luk, smíšeného lesa, jehličnatého lesa a vysočiny
- barva terénu se mění podle biomu a sklonu svahu
- hustota stromů a jejich barevná variace odpovídají typu krajiny
- generování biomů je nezávislé na pořadí načítání chunků, takže hranice zůstávají stabilní

## Základ železničního profilu

- kolejnice jsou generované po křivce podle výšky procedurálního terénu
- pražce zůstávají instancované a kopírují lokální sklon tratě
- trať už není jedna vodorovná deska, která se v kopcích schovává pod zemí nebo levituje

## Spuštění lokálně

Vyžaduje Node.js 22 nebo novější.

```bash
npm install
npm run dev
```

Produkční sestavení:

```bash
npm run build
npm run preview
```

## Ovládání

- Levé tlačítko myši: otáčení kamery
- Pravé tlačítko myši: posun
- Kolečko: přiblížení / oddálení

## Technologie

- Three.js
- TypeScript
- Vite
- Procedurální deterministický noise
- InstancedMesh pro vegetaci
- Chunk streaming a distance-based LOD

## Roadmap

1. **Základní svět:** terén, les, řeka, trať, lokomotiva a kamera.
2. **Streamovaný svět:** dynamické chunky, LOD a efektivní vegetace.
3. **Železnice:** pokládání kolejí, výhybky, vlaky, fyzika a simulace.
4. **Svět:** biomy, síť řek, zajímavá místa a rozšířená simulace.

## Nasazení

Projekt se publikuje staticky na GitHub Pages z větve `gh-pages`. Zdrojový kód je ve větvi `main`. Build a publikování se provádí ručně, bez GitHub Actions.
