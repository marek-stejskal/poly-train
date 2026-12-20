# Poly Train

Browserový low-poly svět s procedurálně generovanou krajinou a železnicí. Projekt je ve fázi raného prototypu.

## Milestone 1 – první hratelná scéna

- Three.js + TypeScript + Vite
- procedurální výška terénu kombinující několik vrstev šumu
- 5 × 5 terénních chunků
- instancovaný les, řeka, koleje a jednoduchá lokomotiva
- orbit kamera s otáčením, přiblížením a posunem
- GitHub Actions workflow pro automatické nasazení na GitHub Pages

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

## Roadmap

1. **Základní svět:** terén, chunková struktura, les, řeka, trať, lokomotiva a kamera.
2. **Rozšíření světa:** skutečné streamování chunků podle kamery/hráče, LOD, biomy a říční síť.
3. **Železnice:** pokládání kolejí, výhybky, vlaky, fyzika a simulace.

## Nasazení

Workflow v `.github/workflows/deploy.yml` sestaví aplikaci a publikuje ji na GitHub Pages. V nastavení repozitáře musí být v **Settings → Pages → Build and deployment → Source** zvoleno **GitHub Actions**.
