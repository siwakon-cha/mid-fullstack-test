package booking

import (
	"context"
	"net/http"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"event-ticket-booking/backend/internal/testutil"
)

// fakeRepo calls check() the same way the real repo does after locking the row.
type fakeRepo struct {
	state       seatState
	createErr   error
	createCalls int
	cancelErr   error
	startsAt    time.Time
}

func (f *fakeRepo) Create(_ context.Context, _, _ int64, qty int, check func(seatState) error) (Booking, error) {
	f.createCalls++
	if f.createErr != nil {
		return Booking{}, f.createErr
	}
	if err := check(f.state); err != nil {
		return Booking{}, err
	}
	return Booking{ID: 1, Quantity: qty, Status: StatusActive}, nil
}

func (f *fakeRepo) ListByUser(context.Context, int64) ([]Booking, error) { return nil, nil }

func (f *fakeRepo) Cancel(_ context.Context, _, _ int64, check func(time.Time) error) (Booking, error) {
	if f.cancelErr != nil {
		return Booking{}, f.cancelErr
	}
	startsAt := f.startsAt
	if startsAt.IsZero() {
		startsAt = time.Now().AddDate(1, 0, 0)
	}
	if err := check(startsAt); err != nil {
		return Booking{}, err
	}
	return Booking{ID: 1, Status: StatusCancelled}, nil
}

// All booking rules live in checkBookable, so one table test covers every case.
func TestCheckBookable(t *testing.T) {
	now := time.Date(2027, 1, 1, 12, 0, 0, 0, time.UTC)
	future := now.Add(24 * time.Hour)

	tests := []struct {
		name     string
		state    seatState
		qty      int
		wantCode string
	}{
		{"จองได้ปกติ", seatState{StartsAt: future, AvailableSeats: 10}, 2, ""},
		{"จองครบ 4 ที่พอดี", seatState{StartsAt: future, AvailableSeats: 10}, 4, ""},
		{"มีอยู่ 2 จองเพิ่ม 2 = 4 พอดี", seatState{StartsAt: future, AvailableSeats: 10, HeldByUser: 2}, 2, ""},
		{"มีอยู่ 2 จองเพิ่ม 3 = เกิน 4", seatState{StartsAt: future, AvailableSeats: 10, HeldByUser: 2}, 3, "BOOKING_LIMIT_EXCEEDED"},
		{"มีครบ 4 แล้ว จองเพิ่ม 1", seatState{StartsAt: future, AvailableSeats: 10, HeldByUser: 4}, 1, "BOOKING_LIMIT_EXCEEDED"},
		{"ที่นั่งเหลือพอดี", seatState{StartsAt: future, AvailableSeats: 3}, 3, ""},
		{"ที่นั่งไม่พอ", seatState{StartsAt: future, AvailableSeats: 1}, 2, "SOLD_OUT"},
		{"ที่นั่งหมด", seatState{StartsAt: future, AvailableSeats: 0}, 1, "SOLD_OUT"},
		{"อีเวนต์เริ่มแล้ว", seatState{StartsAt: now.Add(-time.Minute), AvailableSeats: 10}, 1, "EVENT_STARTED"},
		{"เริ่มตรงเวลาพอดี = ถือว่าเริ่มแล้ว", seatState{StartsAt: now, AvailableSeats: 10}, 1, "EVENT_STARTED"},

		{"เริ่มแล้ว + หมด → แจ้งว่าเริ่มแล้ว", seatState{StartsAt: now.Add(-time.Minute), AvailableSeats: 0}, 1, "EVENT_STARTED"},
		{"เกินโควตา + หมด → แจ้งเกินโควตา", seatState{StartsAt: future, AvailableSeats: 0, HeldByUser: 4}, 1, "BOOKING_LIMIT_EXCEEDED"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := checkBookable(tt.state, tt.qty, now)
			if tt.wantCode == "" {
				assert.NoError(t, err)
				return
			}
			e := testutil.RequireCode(t, err, tt.wantCode)
			assert.Equal(t, http.StatusConflict, e.Status)
		})
	}
}

func TestLimitExceededMessageShowsHeldSeats(t *testing.T) {
	err := checkBookable(seatState{StartsAt: time.Now().Add(time.Hour), AvailableSeats: 10, HeldByUser: 3}, 2, time.Now())
	e := testutil.RequireCode(t, err, "BOOKING_LIMIT_EXCEEDED")
	assert.Contains(t, e.Message, "คุณจองไปแล้ว 3 ที่")
}

func TestServiceCreate_RejectsInvalidQuantityBeforeTouchingDB(t *testing.T) {
	for _, qty := range []int{-1, 0, 5, 100} {
		repo := &fakeRepo{}
		_, err := NewService(repo).Create(context.Background(), 1, 1, CreateInput{Quantity: qty})

		e := testutil.RequireCode(t, err, "VALIDATION_ERROR")
		assert.Contains(t, e.Details, "quantity")
		assert.Zero(t, repo.createCalls, "qty=%d: ไม่ควรเปิด transaction เลย", qty)
	}
}

func TestServiceCreate_UsesInjectedClock(t *testing.T) {
	startsAt := time.Date(2027, 1, 1, 12, 0, 0, 0, time.UTC)
	svc := NewService(&fakeRepo{state: seatState{StartsAt: startsAt, AvailableSeats: 10}})

	svc.now = func() time.Time { return startsAt.Add(-time.Hour) }
	b, err := svc.Create(context.Background(), 1, 1, CreateInput{Quantity: 2})
	require.NoError(t, err, "ก่อนเริ่ม 1 ชม. ต้องจองได้")
	assert.Equal(t, 2, b.Quantity)

	svc.now = func() time.Time { return startsAt.Add(time.Hour) }
	_, err = svc.Create(context.Background(), 1, 1, CreateInput{Quantity: 1})
	testutil.RequireCode(t, err, "EVENT_STARTED")
}

func TestServiceErrorMapping(t *testing.T) {
	ctx := context.Background()

	_, err := NewService(&fakeRepo{createErr: errEventNotFound}).Create(ctx, 1, 1, CreateInput{Quantity: 1})
	assert.Same(t, ErrEventNotFound, err)

	_, err = NewService(&fakeRepo{cancelErr: errBookingNotFound}).Cancel(ctx, 1, 1)
	assert.Same(t, ErrBookingNotFound, err)

	_, err = NewService(&fakeRepo{cancelErr: errAlreadyCancelled}).Cancel(ctx, 1, 1)
	assert.Same(t, ErrAlreadyCancelled, err)

	b, err := NewService(&fakeRepo{}).Cancel(ctx, 1, 1)
	require.NoError(t, err)
	assert.Equal(t, StatusCancelled, b.Status)
}

func TestCheckCancellable(t *testing.T) {
	startsAt := time.Date(2027, 1, 1, 19, 0, 0, 0, time.UTC)
	tests := []struct {
		name    string
		now     time.Time
		wantErr bool
	}{
		{"ก่อนเริ่ม 1 วัน", startsAt.Add(-24 * time.Hour), false},
		{"ก่อนเริ่ม 1 วินาที", startsAt.Add(-time.Second), false},
		{"เริ่มพอดี", startsAt, true},
		{"เริ่มไปแล้ว", startsAt.Add(time.Hour), true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := checkCancellable(startsAt, tt.now)
			if !tt.wantErr {
				assert.NoError(t, err)
				return
			}
			appErr := testutil.RequireCode(t, err, "EVENT_STARTED")
			assert.Equal(t, http.StatusConflict, appErr.Status)
			assert.Contains(t, appErr.Message, "ยกเลิก")
		})
	}
}

func TestServiceCancel_UsesInjectedClock(t *testing.T) {
	startsAt := time.Date(2027, 1, 1, 19, 0, 0, 0, time.UTC)
	svc := NewService(&fakeRepo{startsAt: startsAt})

	svc.now = func() time.Time { return startsAt.Add(-time.Minute) }
	_, err := svc.Cancel(context.Background(), 1, 1)
	require.NoError(t, err)

	svc.now = func() time.Time { return startsAt.Add(time.Minute) }
	_, err = svc.Cancel(context.Background(), 1, 1)
	assert.Same(t, ErrCancelTooLate, err)
}
