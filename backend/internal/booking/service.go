package booking

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"time"

	"event-ticket-booking/backend/internal/httpx"
)

var (
	ErrEventNotFound    = httpx.NewError(http.StatusNotFound, "NOT_FOUND", "ไม่พบอีเวนต์")
	ErrBookingNotFound  = httpx.NewError(http.StatusNotFound, "NOT_FOUND", "ไม่พบการจอง")
	ErrAlreadyCancelled = httpx.NewError(http.StatusConflict, "ALREADY_CANCELLED", "การจองนี้ถูกยกเลิกไปแล้ว")
	ErrEventStarted     = httpx.NewError(http.StatusConflict, "EVENT_STARTED", "อีเวนต์นี้เริ่มไปแล้ว ไม่สามารถจองได้")
	ErrCancelTooLate    = httpx.NewError(http.StatusConflict, "EVENT_STARTED", "อีเวนต์นี้เริ่มไปแล้ว ไม่สามารถยกเลิกการจองได้")
)

func errLimitExceeded(held int) *httpx.Error {
	return httpx.NewError(http.StatusConflict, "BOOKING_LIMIT_EXCEEDED",
		fmt.Sprintf("จองได้สูงสุด %d ที่ต่ออีเวนต์ (คุณจองไปแล้ว %d ที่)", MaxSeatsPerUser, held))
}

func errSoldOut(available int) *httpx.Error {
	if available == 0 {
		return httpx.NewError(http.StatusConflict, "SOLD_OUT", "ที่นั่งเต็มแล้ว")
	}
	return httpx.NewError(http.StatusConflict, "SOLD_OUT",
		fmt.Sprintf("ที่นั่งไม่เพียงพอ (เหลือ %d ที่)", available))
}

type BookingRepository interface {
	Create(ctx context.Context, userID, eventID int64, qty int, check func(seatState) error) (Booking, error)
	ListByUser(ctx context.Context, userID int64) ([]Booking, error)
	Cancel(ctx context.Context, userID, bookingID int64, check func(startsAt time.Time) error) (Booking, error)
}

type Service struct {
	bookings BookingRepository
	now      func() time.Time
}

func NewService(bookings BookingRepository) *Service {
	return &Service{bookings: bookings, now: time.Now}
}

func (s *Service) Create(ctx context.Context, userID, eventID int64, in CreateInput) (Booking, error) {
	fe := httpx.FieldErrors{}
	fe.Check(in.Quantity >= 1 && in.Quantity <= MaxSeatsPerUser, "quantity",
		fmt.Sprintf("จำนวนที่นั่งต้องอยู่ระหว่าง 1–%d", MaxSeatsPerUser))
	if err := fe.Err(); err != nil {
		return Booking{}, err
	}

	b, err := s.bookings.Create(ctx, userID, eventID, in.Quantity, func(st seatState) error {
		return checkBookable(st, in.Quantity, s.now())
	})
	if errors.Is(err, errEventNotFound) {
		return Booking{}, ErrEventNotFound
	}
	return b, err
}

// Booking condition check
func checkBookable(st seatState, qty int, now time.Time) error {
	if !now.Before(st.StartsAt) {
		return ErrEventStarted
	}
	if st.HeldByUser+qty > MaxSeatsPerUser {
		return errLimitExceeded(st.HeldByUser)
	}
	if st.AvailableSeats < qty {
		return errSoldOut(st.AvailableSeats)
	}
	return nil
}

func (s *Service) ListMine(ctx context.Context, userID int64) ([]Booking, error) {
	return s.bookings.ListByUser(ctx, userID)
}

func (s *Service) Cancel(ctx context.Context, userID, bookingID int64) (Booking, error) {
	b, err := s.bookings.Cancel(ctx, userID, bookingID, func(startsAt time.Time) error {
		return checkCancellable(startsAt, s.now())
	})
	switch {
	case errors.Is(err, errBookingNotFound):
		return Booking{}, ErrBookingNotFound
	case errors.Is(err, errAlreadyCancelled):
		return Booking{}, ErrAlreadyCancelled
	}
	return b, err
}

// ยกเลิกได้เฉพาะก่อนอีเวนต์เริ่ม: หลังเริ่มแล้วที่นั่งที่คืนมาก็ไม่มีใครจองได้ และกันการยกเลิกหลังเข้างานไปแล้ว
func checkCancellable(startsAt, now time.Time) error {
	if !now.Before(startsAt) {
		return ErrCancelTooLate
	}
	return nil
}
