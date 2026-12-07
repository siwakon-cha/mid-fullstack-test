package event

import "time"

type Event struct {
	ID             int64     `json:"id"`
	Name           string    `json:"name"`
	Description    string    `json:"description"`
	Location       string    `json:"location"`
	StartsAt       time.Time `json:"startsAt"`
	EndsAt         time.Time `json:"endsAt"`
	TotalSeats     int       `json:"totalSeats"`
	AvailableSeats int       `json:"availableSeats"`
	CreatedAt      time.Time `json:"createdAt"`
	UpdatedAt      time.Time `json:"updatedAt"`
}

type Input struct {
	Name        string `json:"name"`
	Description string `json:"description"`
	Location    string `json:"location"`
	StartsAt    string `json:"startsAt"`
	EndsAt      string `json:"endsAt"`
	TotalSeats  int    `json:"totalSeats"`
}

type eventData struct {
	Name        string
	Description string
	Location    string
	StartsAt    time.Time
	EndsAt      time.Time
	TotalSeats  int
}

type ListQuery struct {
	Q      string
	Cursor string
	Limit  int
}

// Page = Pagination
type Page struct {
	Items      []Event `json:"items"`
	NextCursor *string `json:"nextCursor"` // user pointer: if nil response null in JSON
}
