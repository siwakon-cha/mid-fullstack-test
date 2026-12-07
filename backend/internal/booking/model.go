package booking

import "time"

type Status string

const (
	StatusActive    Status = "active"
	StatusCancelled Status = "cancelled"
)

// maximum seat to 4
const MaxSeatsPerUser = 4

// EventSummary: response small event summary not recall api again
type EventSummary struct {
	ID       int64     `json:"id"`
	Name     string    `json:"name"`
	StartsAt time.Time `json:"startsAt"`
	Location string    `json:"location"`
}

type Booking struct {
	ID          int64        `json:"id"`
	Quantity    int          `json:"quantity"`
	Status      Status       `json:"status"`
	CancelledAt *time.Time   `json:"cancelledAt"`
	Event       EventSummary `json:"event"`
	CreatedAt   time.Time    `json:"createdAt"`
}

type CreateInput struct {
	Quantity int `json:"quantity"`
}

type seatState struct {
	StartsAt       time.Time
	AvailableSeats int
	HeldByUser     int // total seat of user has booked
}
