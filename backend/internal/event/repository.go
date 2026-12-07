package event

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

var (
	errNotFound    = errors.New("event not found")
	errHasBookings = errors.New("event has bookings")
)

// response seatsBelowBookedError in error message
type seatsBelowBookedError struct{ booked int }

func (e *seatsBelowBookedError) Error() string {
	return fmt.Sprintf("total seats below booked seats (%d)", e.booked)
}

type Repository struct {
	pool *pgxpool.Pool
}

func NewRepository(pool *pgxpool.Pool) *Repository {
	return &Repository{pool: pool}
}

const eventColumns = `id, name, description, location, starts_at, ends_at,
	total_seats, available_seats, created_at, updated_at`

func scanEvent(row pgx.Row) (Event, error) {
	var e Event
	err := row.Scan(&e.ID, &e.Name, &e.Description, &e.Location, &e.StartsAt, &e.EndsAt,
		&e.TotalSeats, &e.AvailableSeats, &e.CreatedAt, &e.UpdatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return Event{}, errNotFound
	}
	return e, err
}

// format check value text search
func escapeLike(s string) string {
	return strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`).Replace(s)
}

func (r *Repository) List(ctx context.Context, q string, after *cursor, limit int) ([]Event, error) {
	var (
		where []string
		args  []any
	)
	if q != "" {
		args = append(args, "%"+escapeLike(q)+"%")
		where = append(where, fmt.Sprintf("name ILIKE $%d", len(args))) // ใช้ GIN trigram index
	}
	if after != nil {
		args = append(args, after.StartsAt, after.ID)
		where = append(where, fmt.Sprintf("(starts_at, id) > ($%d, $%d)", len(args)-1, len(args)))
	}

	sql := `SELECT ` + eventColumns + ` FROM events`
	if len(where) > 0 {
		sql += ` WHERE ` + strings.Join(where, " AND ")
	}
	args = append(args, limit)
	sql += fmt.Sprintf(` ORDER BY starts_at, id LIMIT $%d`, len(args))

	rows, err := r.pool.Query(ctx, sql, args...)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (Event, error) {
		return scanEvent(row)
	})
}

func (r *Repository) GetByID(ctx context.Context, id int64) (Event, error) {
	return scanEvent(r.pool.QueryRow(ctx,
		`SELECT `+eventColumns+` FROM events WHERE id = $1`, id))
}

func (r *Repository) Create(ctx context.Context, d eventData) (Event, error) {
	return scanEvent(r.pool.QueryRow(ctx, `
		INSERT INTO events (name, description, location, starts_at, ends_at, total_seats, available_seats)
		VALUES ($1, $2, $3, $4, $5, $6, $6)
		RETURNING `+eventColumns,
		d.Name, d.Description, d.Location, d.StartsAt, d.EndsAt, d.TotalSeats))
}

// update event booking by queue update database
func (r *Repository) Update(ctx context.Context, id int64, d eventData) (Event, error) {
	e, err := scanEvent(r.pool.QueryRow(ctx, `
		UPDATE events SET
			name            = $2,
			description     = $3,
			location        = $4,
			starts_at       = $5,
			ends_at         = $6,
			available_seats = available_seats + ($7 - total_seats),
			total_seats     = $7,
			updated_at      = now()
		WHERE id = $1
		  AND $7 >= total_seats - available_seats
		RETURNING `+eventColumns,
		id, d.Name, d.Description, d.Location, d.StartsAt, d.EndsAt, d.TotalSeats))
	if !errors.Is(err, errNotFound) {
		return e, err
	}

	var booked int
	err = r.pool.QueryRow(ctx,
		`SELECT total_seats - available_seats FROM events WHERE id = $1`, id).Scan(&booked)
	if errors.Is(err, pgx.ErrNoRows) {
		return Event{}, errNotFound
	}
	if err != nil {
		return Event{}, err
	}
	return Event{}, &seatsBelowBookedError{booked: booked}
}

// Delete will check FK cannot delete when event has user booked
func (r *Repository) Delete(ctx context.Context, id int64) error {
	tag, err := r.pool.Exec(ctx, `DELETE FROM events WHERE id = $1`, id)
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == "23503" { // foreign_key_violation
		return errHasBookings
	}
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return errNotFound
	}
	return nil
}
