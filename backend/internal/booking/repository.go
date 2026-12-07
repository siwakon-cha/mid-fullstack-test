package booking

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var (
	errEventNotFound    = errors.New("event not found")
	errBookingNotFound  = errors.New("booking not found")
	errAlreadyCancelled = errors.New("booking already cancelled")
)

type Repository struct {
	pool *pgxpool.Pool
}

func NewRepository(pool *pgxpool.Pool) *Repository {
	return &Repository{pool: pool}
}

const bookingSelect = `
	SELECT b.id, b.quantity, b.status, b.cancelled_at, b.created_at,
	       e.id, e.name, e.starts_at, e.location
	FROM bookings b
	JOIN events e ON e.id = b.event_id`

func scanBooking(row pgx.Row) (Booking, error) {
	var b Booking
	err := row.Scan(&b.ID, &b.Quantity, &b.Status, &b.CancelledAt, &b.CreatedAt,
		&b.Event.ID, &b.Event.Name, &b.Event.StartsAt, &b.Event.Location)
	if errors.Is(err, pgx.ErrNoRows) {
		return Booking{}, errBookingNotFound
	}
	return b, err
}

func (r *Repository) Create(ctx context.Context, userID, eventID int64, qty int,
	check func(seatState) error) (Booking, error) {

	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return Booking{}, err
	}

	defer tx.Rollback(ctx)

	var st seatState
	var ev EventSummary
	// update events by id
	err = tx.QueryRow(ctx, `
		SELECT id, name, starts_at, location, available_seats
		FROM events WHERE id = $1
		FOR UPDATE`, eventID).
		Scan(&ev.ID, &ev.Name, &ev.StartsAt, &ev.Location, &st.AvailableSeats)
	if errors.Is(err, pgx.ErrNoRows) {
		return Booking{}, errEventNotFound
	}
	if err != nil {
		return Booking{}, err
	}
	st.StartsAt = ev.StartsAt

	// select quantity bookings by event id
	err = tx.QueryRow(ctx, `
		SELECT COALESCE(SUM(quantity), 0) FROM bookings
		WHERE event_id = $1 AND user_id = $2 AND status = 'active'`, eventID, userID).
		Scan(&st.HeldByUser)
	if err != nil {
		return Booking{}, err
	}

	if err := check(st); err != nil {
		return Booking{}, err
	}

	// update events -> available_seats
	if _, err := tx.Exec(ctx,
		`UPDATE events SET available_seats = available_seats - $1, updated_at = now() WHERE id = $2`,
		qty, eventID); err != nil {
		return Booking{}, err
	}

	b := Booking{Quantity: qty, Status: StatusActive, Event: ev}
	err = tx.QueryRow(ctx, `
		INSERT INTO bookings (user_id, event_id, quantity) VALUES ($1, $2, $3)
		RETURNING id, created_at`, userID, eventID, qty).Scan(&b.ID, &b.CreatedAt)
	if err != nil {
		return Booking{}, err
	}

	return b, tx.Commit(ctx)
}

// ListByUser order by desc
func (r *Repository) ListByUser(ctx context.Context, userID int64) ([]Booking, error) {
	rows, err := r.pool.Query(ctx, bookingSelect+`
		WHERE b.user_id = $1
		ORDER BY b.created_at DESC, b.id DESC`, userID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (Booking, error) {
		return scanBooking(row)
	})
}

func (r *Repository) Cancel(ctx context.Context, userID, bookingID int64,
	check func(startsAt time.Time) error) (Booking, error) {

	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return Booking{}, err
	}
	defer tx.Rollback(ctx)

	var (
		eventID  int64
		qty      int
		status   Status
		startsAt time.Time
	)
	// WHERE user_id = $2: booking ของคนอื่นจะ "ไม่พบ" (404) ไม่บอกว่ามีอยู่จริง (กัน IDOR)
	err = tx.QueryRow(ctx, `
		SELECT b.event_id, b.quantity, b.status, e.starts_at
		FROM bookings b
		JOIN events e ON e.id = b.event_id
		WHERE b.id = $1 AND b.user_id = $2
		FOR UPDATE OF b`, bookingID, userID).Scan(&eventID, &qty, &status, &startsAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return Booking{}, errBookingNotFound
	}
	if err != nil {
		return Booking{}, err
	}
	if status == StatusCancelled {
		return Booking{}, errAlreadyCancelled
	}
	if err := check(startsAt); err != nil {
		return Booking{}, err
	}

	if _, err := tx.Exec(ctx, `
		UPDATE bookings SET status = 'cancelled', cancelled_at = now()
		WHERE id = $1`, bookingID); err != nil {
		return Booking{}, err
	}

	if _, err := tx.Exec(ctx,
		`UPDATE events SET available_seats = available_seats + $2, updated_at = now() WHERE id = $1`,
		eventID, qty); err != nil {
		return Booking{}, err
	}

	b, err := scanBooking(tx.QueryRow(ctx, bookingSelect+` WHERE b.id = $1`, bookingID))
	if err != nil {
		return Booking{}, err
	}
	return b, tx.Commit(ctx)
}
