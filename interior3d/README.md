# Interior3D

Scaffold di un'app di interior ed exterior design 3D: editor di stanze, arredi con misure reali, test di collisione e vestibilità, parsing di planimetrie DXF.

L'architettura completa (schema dati, stack, logica di parsing e collisione, roadmap) è nel documento di progetto. Questo repository ne implementa il nucleo funzionante; il resto è indicato nella sezione «Cosa manca».

## Struttura

```
apps/
  web/                React + Three.js (React Three Fiber): editor 3D con arredi trascinabili
  api/                NestJS: progetti (in memoria) e inoltro dei file al worker di parsing
packages/
  geometry-kernel/    TypeScript puro: OBB, SAT, ingombri, ante porte, test «ci sta?», mq stanze
services/
  parser/             Python (FastAPI): DXF -> segmenti in metri -> poligoni delle stanze (Shapely)
db/schema.sql         PostgreSQL + PostGIS
docker-compose.yml    Postgres/PostGIS, Redis, parser
.github/workflows/    CI: typecheck, test, build
```

## Avvio rapido

Requisiti: Node 20+, pnpm 9+, Python 3.12+, Docker (opzionale).

```bash
pnpm install
pnpm test            # test del kernel geometrico
pnpm typecheck

# Frontend (http://localhost:5173)
pnpm dev:web

# API (http://localhost:3000)
pnpm dev:api

# Worker di parsing (http://localhost:8001)
cd services/parser
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
pytest
uvicorn app.main:app --port 8001 --reload

# Database e servizi di supporto
docker compose up -d db redis
```

Prova il parsing: `curl -F file=@pianta.dxf "http://localhost:3000/parse/dxf"` restituisce segmenti e stanze con i mq.
Se il DXF non dichiara le unità (`needs_calibration: true`), ripeti la chiamata con `?scale=0.001` (millimetri) o il valore corretto in metri per unità.

## Pubblicare su GitHub

```bash
git init -b main
git add .
git commit -m "Scaffold iniziale"
gh repo create interior3d --private --source=. --push
```

Senza `gh`: crea un repository vuoto su github.com, poi `git remote add origin <url>` e `git push -u origin main`.

## Cosa c'è

- **Kernel geometrico:** SAT su rettangoli orientati con controllo dell'intervallo verticale, contenimento in stanze non convesse, zone di rispetto per ogni lato, area di apertura delle porte, ricerca di pose valide su griglia, calcolo dei mq e del centroide per le etichette. 14 test.
- **Editor web:** stanza, muri, porta, tre arredi del catalogo demo trascinabili con feedback in tempo reale (rosso = non valido, motivo nel pannello), mq della stanza.
- **Worker di parsing:** DXF vettoriale con conversione delle unità (`$INSUNITS`), filtro dei layer dei muri, pulizia topologica con snapping e `polygonize`. 8 test.
- **Schema database:** tutte le entità dell'architettura, con indici GiST e `area_m2` generata da `ST_Area`.

## Cosa manca (prossimi passi)

1. **Parsing da PDF e foto:** segmentazione ML (muri, porte, finestre) e revisione assistita in 2D con punteggio di confidenza.
2. **Aperture e muri editabili nel frontend:** oggi la scena è letta da dati demo; serve l'editor 2D con ricalcolo delle stanze al movimento di un tramezzo (il worker ha già `rooms_from_segments`).
3. **Persistenza:** sostituire l'archivio in memoria dell'API con repository su PostgreSQL, upload su S3, code BullMQ/Temporal.
4. **Esterni:** integrazione WMS/WFS del catasto (verificare la licenza d'uso commerciale), mesh del terreno TIN, libreria botanica.
5. **Catalogo e commerce:** adapter per brand, import dei feed, modelli glTF e proxy di collisione, deep link al carrello.
6. **Materiali e video:** editor colori e materiali PBR per oggetto, walkthrough in prima persona, esportazione video su worker GPU.
7. **Fori nei muri per porte e finestre:** i muri sono ancora parallelepipedi pieni (CSG o mesh parametrica).

## Note

- Unità: metri e radianti nel kernel; centimetri per le misure del catalogo.
- Il «ci sta?» campiona una griglia (passo 10 cm di default): è una verifica pratica, non una dimostrazione esatta.
- Nessuna licenza è inclusa: aggiungine una prima di rendere pubblico il repository.
