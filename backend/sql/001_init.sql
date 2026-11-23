-- Schéma initial de Dem (MVP)

CREATE TABLE users (
  id            BIGSERIAL PRIMARY KEY,
  phone         TEXT NOT NULL UNIQUE,
  name          TEXT,
  role          TEXT NOT NULL DEFAULT 'passenger'
                CHECK (role IN ('passenger', 'driver', 'admin')),
  rating_sum    INTEGER NOT NULL DEFAULT 0,
  rating_count  INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE drivers (
  user_id              BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  status               TEXT NOT NULL DEFAULT 'pending'
                       CHECK (status IN ('pending', 'approved', 'suspended')),
  license_number       TEXT NOT NULL,
  vehicle_make         TEXT NOT NULL,
  vehicle_model        TEXT NOT NULL,
  vehicle_color        TEXT NOT NULL,
  plate                TEXT NOT NULL UNIQUE,
  is_online            BOOLEAN NOT NULL DEFAULT false,
  lat                  DOUBLE PRECISION,
  lng                  DOUBLE PRECISION,
  location_updated_at  TIMESTAMPTZ,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX drivers_available_idx ON drivers (status, is_online, lat);

-- Une seule ligne : la grille tarifaire en vigueur (modifiable depuis l'admin).
CREATE TABLE tariff (
  id               INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  base_fare        INTEGER NOT NULL,          -- FCFA, prise en charge
  per_km           INTEGER NOT NULL,          -- FCFA par km
  per_minute       INTEGER NOT NULL,          -- FCFA par minute estimée
  minimum_fare     INTEGER NOT NULL,          -- FCFA, prix plancher
  rounding         INTEGER NOT NULL,          -- arrondi au multiple supérieur (ex. 100 F)
  road_factor      NUMERIC(4,2) NOT NULL,     -- distance route ≈ distance à vol d'oiseau × facteur
  avg_speed_kmh    NUMERIC(5,2) NOT NULL,     -- vitesse moyenne en ville
  commission_rate  NUMERIC(4,3) NOT NULL,     -- part prélevée par Dem (0.10 = 10 %)
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Valeurs de départ à ajuster selon votre étude de prix.
INSERT INTO tariff (base_fare, per_km, per_minute, minimum_fare, rounding, road_factor, avg_speed_kmh, commission_rate)
VALUES (500, 200, 20, 1000, 100, 1.30, 18, 0.100);

CREATE TABLE rides (
  id                   BIGSERIAL PRIMARY KEY,
  passenger_id         BIGINT NOT NULL REFERENCES users(id),
  driver_id            BIGINT REFERENCES users(id),
  status               TEXT NOT NULL DEFAULT 'requested'
                       CHECK (status IN ('requested', 'accepted', 'arrived', 'in_progress',
                                         'completed', 'cancelled', 'no_driver')),
  pickup_label         TEXT,
  pickup_lat           DOUBLE PRECISION NOT NULL,
  pickup_lng           DOUBLE PRECISION NOT NULL,
  dropoff_label        TEXT,
  dropoff_lat          DOUBLE PRECISION NOT NULL,
  dropoff_lng          DOUBLE PRECISION NOT NULL,
  distance_km          NUMERIC(6,2) NOT NULL,
  duration_min         INTEGER NOT NULL,
  price                INTEGER NOT NULL,
  commission           INTEGER,
  payment_method       TEXT NOT NULL DEFAULT 'cash'
                       CHECK (payment_method IN ('cash', 'wave', 'orange_money')),
  cancelled_by         TEXT CHECK (cancelled_by IN ('passenger', 'driver', 'system')),
  rating_by_passenger  SMALLINT CHECK (rating_by_passenger BETWEEN 1 AND 5),
  rating_by_driver     SMALLINT CHECK (rating_by_driver BETWEEN 1 AND 5),
  requested_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  accepted_at          TIMESTAMPTZ,
  arrived_at           TIMESTAMPTZ,
  started_at           TIMESTAMPTZ,
  completed_at         TIMESTAMPTZ,
  cancelled_at         TIMESTAMPTZ
);

-- La base garantit qu'un passager ou un chauffeur n'a jamais deux courses actives.
CREATE UNIQUE INDEX rides_one_active_per_passenger ON rides (passenger_id)
  WHERE status IN ('requested', 'accepted', 'arrived', 'in_progress');
CREATE UNIQUE INDEX rides_one_active_per_driver ON rides (driver_id)
  WHERE status IN ('accepted', 'arrived', 'in_progress');
CREATE INDEX rides_driver_completed_idx ON rides (driver_id, completed_at) WHERE status = 'completed';
