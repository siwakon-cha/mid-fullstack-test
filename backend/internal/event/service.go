package event

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"event-ticket-booking/backend/internal/httpx"
)

const (
	DefaultLimit = 20
	MaxLimit     = 50 // protect client request > 50 row
	MaxSeats     = 100_000
)

var (
	ErrNotFound      = httpx.NewError(http.StatusNotFound, "NOT_FOUND", "ไม่พบอีเวนต์")
	ErrInvalidCursor = httpx.NewError(http.StatusBadRequest, "INVALID_CURSOR", "cursor ไม่ถูกต้อง")
	ErrHasBookings   = httpx.NewError(http.StatusConflict, "EVENT_HAS_BOOKINGS", "อีเวนต์นี้มีประวัติการจองแล้ว ลบไม่ได้")
)

func errSeatsBelowBooked(booked int) *httpx.Error {
	return httpx.NewError(http.StatusConflict, "SEATS_BELOW_BOOKED",
		fmt.Sprintf("มีผู้จองไปแล้ว %d ที่ ลดจำนวนที่นั่งต่ำกว่านี้ไม่ได้", booked))
}

type EventRepository interface {
	List(ctx context.Context, q string, after *cursor, limit int) ([]Event, error)
	GetByID(ctx context.Context, id int64) (Event, error)
	Create(ctx context.Context, d eventData) (Event, error)
	Update(ctx context.Context, id int64, d eventData) (Event, error)
	Delete(ctx context.Context, id int64) error
}

type Service struct {
	events EventRepository
}

func NewService(events EventRepository) *Service {
	return &Service{events: events}
}

func (s *Service) List(ctx context.Context, query ListQuery) (Page, error) {
	q := strings.TrimSpace(query.Q)
	fe := httpx.FieldErrors{}
	fe.Check(utf8.RuneCountInString(q) <= 100, "q", "คำค้นหายาวเกิน 100 ตัวอักษร")
	fe.Check(query.Limit >= 1 && query.Limit <= MaxLimit, "limit", fmt.Sprintf("limit ต้องอยู่ระหว่าง 1–%d", MaxLimit))
	if err := fe.Err(); err != nil {
		return Page{}, err
	}

	var after *cursor
	if query.Cursor != "" {
		c, err := decodeCursor(query.Cursor)
		if err != nil {
			return Page{}, ErrInvalidCursor
		}
		after = &c
	}

	items, err := s.events.List(ctx, q, after, query.Limit+1)
	if err != nil {
		return Page{}, err
	}

	page := Page{Items: items}
	if len(items) > query.Limit {
		page.Items = items[:query.Limit]
		last := page.Items[len(page.Items)-1]
		next := cursor{StartsAt: last.StartsAt, ID: last.ID}.encode()
		page.NextCursor = &next
	}
	return page, nil
}

func (s *Service) Get(ctx context.Context, id int64) (Event, error) {
	e, err := s.events.GetByID(ctx, id)
	if errors.Is(err, errNotFound) {
		return Event{}, ErrNotFound
	}
	return e, err
}

func (s *Service) Create(ctx context.Context, in Input) (Event, error) {
	d, err := validate(in)
	if err != nil {
		return Event{}, err
	}
	return s.events.Create(ctx, d)
}

func (s *Service) Update(ctx context.Context, id int64, in Input) (Event, error) {
	d, err := validate(in)
	if err != nil {
		return Event{}, err
	}
	e, err := s.events.Update(ctx, id, d)

	var below *seatsBelowBookedError
	switch {
	case errors.Is(err, errNotFound):
		return Event{}, ErrNotFound
	case errors.As(err, &below): // errors.As: ดึงค่า booked ออกมาจาก error ได้
		return Event{}, errSeatsBelowBooked(below.booked)
	}
	return e, err
}

func (s *Service) Delete(ctx context.Context, id int64) error {
	err := s.events.Delete(ctx, id)
	switch {
	case errors.Is(err, errNotFound):
		return ErrNotFound
	case errors.Is(err, errHasBookings):
		return ErrHasBookings
	}
	return err
}

// validate rule same parseEventForm FE (and CHECK in DB again)
func validate(in Input) (eventData, error) {
	d := eventData{
		Name:        strings.TrimSpace(in.Name),
		Description: strings.TrimSpace(in.Description),
		Location:    strings.TrimSpace(in.Location),
		TotalSeats:  in.TotalSeats,
	}

	fe := httpx.FieldErrors{}
	fe.Check(d.Name != "" && utf8.RuneCountInString(d.Name) <= 200, "name", "กรุณากรอกชื่อ (ไม่เกิน 200 ตัวอักษร)")
	fe.Check(utf8.RuneCountInString(d.Description) <= 5000, "description", "รายละเอียดยาวเกิน 5,000 ตัวอักษร")
	fe.Check(d.Location != "" && utf8.RuneCountInString(d.Location) <= 200, "location", "กรุณากรอกสถานที่ (ไม่เกิน 200 ตัวอักษร)")
	fe.Check(d.TotalSeats >= 1 && d.TotalSeats <= MaxSeats, "totalSeats", "จำนวนที่นั่งต้องเป็นจำนวนเต็ม 1–100,000")

	var errStart, errEnd error
	d.StartsAt, errStart = time.Parse(time.RFC3339, in.StartsAt)
	d.EndsAt, errEnd = time.Parse(time.RFC3339, in.EndsAt)
	fe.Check(errStart == nil, "startsAt", "วันเวลาเริ่มไม่ถูกต้อง (ต้องเป็น ISO 8601 เช่น 2027-01-31T19:00:00+07:00)")
	fe.Check(errEnd == nil, "endsAt", "วันเวลาสิ้นสุดไม่ถูกต้อง")
	if errStart == nil && errEnd == nil {
		fe.Check(d.EndsAt.After(d.StartsAt), "endsAt", "เวลาสิ้นสุดต้องหลังเวลาเริ่ม")
	}

	return d, fe.Err()
}
