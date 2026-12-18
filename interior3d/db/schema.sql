-- Schema PostgreSQL + PostGIS per l'app di interior/exterior design 3D.
-- Unità: metri per le geometrie, centimetri per le dimensioni del catalogo.

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ───────── Utenti e progetti ─────────
CREATE TABLE users (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email       text NOT NULL UNIQUE,
  name        text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE teams (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE projects (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id    uuid NOT NULL REFERENCES users(id),
  team_id     uuid REFERENCES teams(id),
  name        text NOT NULL,
  units       text NOT NULL DEFAULT 'm',
  geo_origin  geometry(Point, 4326),
  crs         text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- Stato completo del progetto per undo, branch e collaborazione.
CREATE TABLE project_versions (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id   uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  parent_id    uuid REFERENCES project_versions(id),
  snapshot_ref text NOT NULL,            -- chiave S3 dello snapshot JSON compresso
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- ───────── Input e job asincroni ─────────
CREATE TABLE source_files (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id     uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  type           text NOT NULL CHECK (type IN ('pdf', 'dxf', 'dwg', 'img')),
  s3_key         text NOT NULL,
  scale_m_per_px numeric,                -- calibrazione per input raster
  status         text NOT NULL DEFAULT 'uploaded'
);

CREATE TABLE jobs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind        text NOT NULL,             -- parse_2d | render_video | import_feed ...
  state       text NOT NULL DEFAULT 'queued'
              CHECK (state IN ('queued', 'running', 'done', 'failed')),
  input_ref   text,
  output_ref  text,
  confidence  numeric CHECK (confidence BETWEEN 0 AND 1),
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- ───────── Edificio ─────────
CREATE TABLE levels (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id  uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  elevation_m numeric NOT NULL DEFAULT 0,
  height_m    numeric NOT NULL DEFAULT 2.7
);

CREATE TABLE materials (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name      text NOT NULL,
  pbr_maps  jsonb NOT NULL DEFAULT '{}'::jsonb,   -- albedo, normal, roughness, ...
  brand_id  uuid
);

CREATE TABLE walls (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  level_id        uuid NOT NULL REFERENCES levels(id) ON DELETE CASCADE,
  geom            geometry(LineString) NOT NULL,
  thickness_m     numeric NOT NULL DEFAULT 0.1,
  height_m        numeric NOT NULL DEFAULT 2.7,
  material_id     uuid REFERENCES materials(id),
  is_load_bearing boolean NOT NULL DEFAULT false
);
CREATE INDEX walls_geom_gix ON walls USING GIST (geom);

CREATE TABLE openings (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wall_id         uuid NOT NULL REFERENCES walls(id) ON DELETE CASCADE,
  kind            text NOT NULL CHECK (kind IN ('door', 'window')),
  offset_m        numeric NOT NULL,      -- distanza dall'inizio del muro
  width_m         numeric NOT NULL,
  height_m        numeric NOT NULL,
  sill_m          numeric NOT NULL DEFAULT 0,
  swing_side      smallint NOT NULL DEFAULT 1 CHECK (swing_side IN (-1, 1)),
  catalog_item_id uuid
);

CREATE TABLE rooms (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  level_id          uuid NOT NULL REFERENCES levels(id) ON DELETE CASCADE,
  label             text NOT NULL DEFAULT '',
  type              text,
  polygon           geometry(Polygon) NOT NULL,
  area_m2           numeric GENERATED ALWAYS AS (ST_Area(polygon)) STORED,
  floor_material_id uuid REFERENCES materials(id)
);
CREATE INDEX rooms_polygon_gix ON rooms USING GIST (polygon);

-- ───────── Esterni e catasto ─────────
CREATE TABLE parcels (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id    uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  cadastral_ref text,                    -- foglio / particella
  boundary      geometry(Polygon) NOT NULL,
  dtm_ref       text
);
CREATE INDEX parcels_boundary_gix ON parcels USING GIST (boundary);

CREATE TABLE terrain (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parcel_id   uuid NOT NULL REFERENCES parcels(id) ON DELETE CASCADE,
  mesh_ref    text,
  contours    geometry(MultiLineString)
);

CREATE TABLE zones (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parcel_id   uuid NOT NULL REFERENCES parcels(id) ON DELETE CASCADE,
  kind        text NOT NULL CHECK (kind IN ('lawn', 'path', 'pool', 'bed')),
  polygon     geometry(Polygon) NOT NULL,
  material_id uuid REFERENCES materials(id)
);
CREATE INDEX zones_polygon_gix ON zones USING GIST (polygon);

-- ───────── Catalogo multi-brand e botanica ─────────
CREATE TABLE brands (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name      text NOT NULL,
  feed_url  text
);
ALTER TABLE materials ADD FOREIGN KEY (brand_id) REFERENCES brands(id);

CREATE TABLE catalog_items (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id        uuid NOT NULL REFERENCES brands(id),
  sku             text NOT NULL,
  category        text NOT NULL,
  w_cm            numeric NOT NULL,
  d_cm            numeric NOT NULL,
  h_cm            numeric NOT NULL,
  model_ref       text,
  collision_proxy text,
  anchor          text NOT NULL DEFAULT 'floor' CHECK (anchor IN ('floor', 'wall', 'ceiling')),
  clearance       jsonb NOT NULL DEFAULT '{}'::jsonb,   -- {front, back, left, right} in cm
  price           numeric,
  currency        text DEFAULT 'EUR',
  buy_url         text,
  variants        jsonb NOT NULL DEFAULT '[]'::jsonb,
  UNIQUE (brand_id, sku)
);
CREATE INDEX catalog_items_category_idx ON catalog_items (category);

ALTER TABLE openings ADD FOREIGN KEY (catalog_item_id) REFERENCES catalog_items(id);

CREATE TABLE plants (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  species         text NOT NULL,
  indoor_outdoor  text NOT NULL CHECK (indoor_outdoor IN ('indoor', 'outdoor', 'both')),
  h_adult_cm      numeric,
  spread_cm       numeric,
  light_need      text,
  hardiness_zone  text,
  model_lods      jsonb NOT NULL DEFAULT '[]'::jsonb
);

-- ───────── Scena ─────────
CREATE TABLE placed_objects (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  level_id   uuid REFERENCES levels(id) ON DELETE CASCADE,
  ref_type   text NOT NULL CHECK (ref_type IN ('catalog', 'plant', 'custom')),
  ref_id     uuid,
  transform  jsonb NOT NULL,             -- {x, y, z, rotation, scale}
  parent_id  uuid REFERENCES placed_objects(id),
  locked     boolean NOT NULL DEFAULT false
);

CREATE TABLE material_overrides (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  object_id   uuid NOT NULL REFERENCES placed_objects(id) ON DELETE CASCADE,
  slot        text NOT NULL,
  material_id uuid REFERENCES materials(id),
  color_hex   text CHECK (color_hex ~ '^#[0-9a-fA-F]{6}$'),
  uv_params   jsonb
);

-- ───────── Export ─────────
CREATE TABLE exports (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id  uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  kind        text NOT NULL CHECK (kind IN ('video', 'glb', 'pdf')),
  camera_path jsonb,                     -- keyframe della spline di camera
  s3_key      text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
