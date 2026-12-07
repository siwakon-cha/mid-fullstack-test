-- +goose Up

-- pg_trgm: search by index
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- table users
CREATE TABLE users (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    first_name    TEXT NOT NULL CHECK (char_length(first_name) BETWEEN 1 AND 100),
    last_name     TEXT NOT NULL CHECK (char_length(last_name)  BETWEEN 1 AND 100),
    email         TEXT NOT NULL CHECK (char_length(email) BETWEEN 3 AND 254),
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- email check duplicate
-- set index user email
CREATE UNIQUE INDEX users_email_lower_key ON users (lower(email));

-- table events
CREATE TABLE events (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name            TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 200),
    description     TEXT NOT NULL DEFAULT '' CHECK (char_length(description) <= 5000),
    location        TEXT NOT NULL CHECK (char_length(location) BETWEEN 1 AND 200),
    starts_at       TIMESTAMPTZ NOT NULL,
    ends_at         TIMESTAMPTZ NOT NULL,
    total_seats     INTEGER NOT NULL CHECK (total_seats > 0),
    available_seats INTEGER NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),

    -- rule condition check date and seat.
    CONSTRAINT events_time_range  CHECK (ends_at > starts_at),
    CONSTRAINT events_seats_range CHECK (available_seats BETWEEN 0 AND total_seats)
);

-- set index for cursor pagination
CREATE INDEX events_starts_at_id_idx ON events (starts_at, id);

-- set index event name
CREATE INDEX events_name_trgm_idx ON events USING gin (name gin_trgm_ops);

-- bookings
CREATE TABLE bookings (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    -- ON DELETE RESTRICT: protect event is use has booking res -> 409 EVENT_HAS_BOOKINGS
    user_id      BIGINT NOT NULL REFERENCES users (id)  ON DELETE RESTRICT,
    event_id     BIGINT NOT NULL REFERENCES events (id) ON DELETE RESTRICT,
    quantity     SMALLINT NOT NULL CHECK (quantity BETWEEN 1 AND 4),
    status       TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled')),
    cancelled_at TIMESTAMPTZ,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT bookings_cancelled_consistency
        CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL))
);

-- set index booking of user
CREATE INDEX bookings_user_created_idx ON bookings (user_id, created_at DESC);

-- when delete event need id for search bookings by event_id
CREATE INDEX bookings_event_user_idx ON bookings (event_id, user_id);

-- +goose Down
DROP TABLE IF EXISTS bookings;
DROP TABLE IF EXISTS events;
DROP TABLE IF EXISTS users;