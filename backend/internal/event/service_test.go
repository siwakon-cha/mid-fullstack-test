package event

import (
	"context"
	"encoding/base64"
	"strings"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"event-ticket-booking/backend/internal/testutil"
)

func validInput() Input {
	return Input{
		Name:       "Bangkok Jazz Night",
		Location:   "Lido Connect",
		StartsAt:   "2027-01-31T19:00:00+07:00",
		EndsAt:     "2027-01-31T22:00:00+07:00",
		TotalSeats: 100,
	}
}

func TestValidate(t *testing.T) {
	tests := []struct {
		name      string
		modify    func(*Input)
		wantField string
	}{
		{"ข้อมูลถูกต้อง", func(*Input) {}, ""},
		{"รับเวลาแบบมี ms จาก toISOString() ของ FE", func(in *Input) {
			in.StartsAt, in.EndsAt = "2027-01-10T12:00:00.000Z", "2027-01-10T15:00:00.000Z"
		}, ""},
		{"ชื่อมีแต่ช่องว่าง", func(in *Input) { in.Name = "   " }, "name"},
		{"ชื่อยาวเกิน 200", func(in *Input) { in.Name = strings.Repeat("ก", 201) }, "name"},
		{"รายละเอียดยาวเกิน 5000", func(in *Input) { in.Description = strings.Repeat("x", 5001) }, "description"},
		{"สถานที่ว่าง", func(in *Input) { in.Location = "" }, "location"},
		{"ที่นั่ง 0", func(in *Input) { in.TotalSeats = 0 }, "totalSeats"},
		{"ที่นั่งเกิน 100,000", func(in *Input) { in.TotalSeats = 100_001 }, "totalSeats"},
		{"วันที่ไม่มี timezone", func(in *Input) { in.StartsAt = "2027-01-31T19:00:00" }, "startsAt"},
		{"วันที่ผิดรูปแบบ", func(in *Input) { in.EndsAt = "tomorrow" }, "endsAt"},
		{"จบก่อนเริ่ม", func(in *Input) { in.EndsAt = "2027-01-31T18:00:00+07:00" }, "endsAt"},
		{"จบเวลาเดียวกับที่เริ่ม", func(in *Input) { in.EndsAt = in.StartsAt }, "endsAt"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			in := validInput()
			tt.modify(&in)
			_, err := validate(in)

			if tt.wantField == "" {
				assert.NoError(t, err)
				return
			}
			e := testutil.RequireCode(t, err, "VALIDATION_ERROR")
			assert.Contains(t, e.Details, tt.wantField)
		})
	}
}

func TestValidate_TrimsAndParsesTime(t *testing.T) {
	in := validInput()
	in.Name = "  Jazz  "
	d, err := validate(in)
	require.NoError(t, err)
	assert.Equal(t, "Jazz", d.Name)
	assert.True(t, d.StartsAt.Equal(time.Date(2027, 1, 31, 12, 0, 0, 0, time.UTC)), "19:00 +07:00 = 12:00 UTC")
}

func b64(s string) string { return base64.RawURLEncoding.EncodeToString([]byte(s)) }

func TestCursorRoundTrip(t *testing.T) {
	want := cursor{StartsAt: time.Date(2027, 1, 31, 12, 0, 0, 123456789, time.UTC), ID: 42}
	got, err := decodeCursor(want.encode())
	require.NoError(t, err)
	assert.True(t, got.StartsAt.Equal(want.StartsAt))
	assert.Equal(t, want.ID, got.ID)
}

func TestDecodeCursor_Invalid(t *testing.T) {
	for name, s := range map[string]string{
		"ไม่ใช่ base64":   "!!!",
		"ไม่มีตัวคั่น |":  b64("2027-01-01T00:00:00Z"),
		"id ไม่ใช่ตัวเลข": b64("2027-01-01T00:00:00Z|abc"),
		"id ติดลบ":        b64("2027-01-01T00:00:00Z|-1"),
		"เวลาผิดรูปแบบ":   b64("yesterday|1"),
	} {
		_, err := decodeCursor(s)
		assert.Error(t, err, name)
	}
}

type fakeRepo struct {
	EventRepository
	events    []Event
	gotLimit  int
	gotAfter  *cursor
	gotQuery  string
	updateErr error
	deleteErr error
}

func (f *fakeRepo) List(_ context.Context, q string, after *cursor, limit int) ([]Event, error) {
	f.gotQuery, f.gotAfter, f.gotLimit = q, after, limit
	if len(f.events) > limit {
		return f.events[:limit], nil
	}
	return f.events, nil
}

func (f *fakeRepo) Update(context.Context, int64, eventData) (Event, error) {
	return Event{}, f.updateErr
}

func (f *fakeRepo) Delete(context.Context, int64) error { return f.deleteErr }

func makeEvents(n int) []Event {
	base := time.Date(2027, 1, 1, 0, 0, 0, 0, time.UTC)
	out := make([]Event, n)
	for i := range out {
		out[i] = Event{ID: int64(i + 1), StartsAt: base.Add(time.Duration(i) * time.Hour)}
	}
	return out
}

func TestList_FetchesOneExtraToDetectNextPage(t *testing.T) {
	repo := &fakeRepo{events: makeEvents(10)}
	page, err := NewService(repo).List(context.Background(), ListQuery{Limit: 3})
	require.NoError(t, err)

	assert.Equal(t, 4, repo.gotLimit, "ต้องขอ limit+1 จาก repo")
	assert.Len(t, page.Items, 3)
	require.NotNil(t, page.NextCursor, "ยังมีหน้าถัดไป")

	c, err := decodeCursor(*page.NextCursor)
	require.NoError(t, err)
	assert.Equal(t, int64(3), c.ID, "cursor ต้องชี้ไปที่รายการสุดท้ายของหน้า")
}

func TestList_LastPageHasNoCursor(t *testing.T) {
	page, err := NewService(&fakeRepo{events: makeEvents(3)}).List(context.Background(), ListQuery{Limit: 3})
	require.NoError(t, err)
	assert.Len(t, page.Items, 3)
	assert.Nil(t, page.NextCursor)
}

func TestList_TrimsQueryAndPassesCursor(t *testing.T) {
	repo := &fakeRepo{}
	c := cursor{StartsAt: time.Date(2027, 1, 1, 0, 0, 0, 0, time.UTC), ID: 7}
	_, err := NewService(repo).List(context.Background(), ListQuery{Limit: 5, Q: "  jazz ", Cursor: c.encode()})
	require.NoError(t, err)
	assert.Equal(t, "jazz", repo.gotQuery)
	require.NotNil(t, repo.gotAfter)
	assert.Equal(t, int64(7), repo.gotAfter.ID)
}

func TestList_Validation(t *testing.T) {
	tests := []struct {
		name  string
		query ListQuery
		want  string
	}{
		{"limit 0", ListQuery{Limit: 0}, "VALIDATION_ERROR"},
		{"limit เกิน MaxLimit", ListQuery{Limit: MaxLimit + 1}, "VALIDATION_ERROR"},
		{"q ยาวเกิน 100", ListQuery{Limit: 10, Q: strings.Repeat("a", 101)}, "VALIDATION_ERROR"},
		{"cursor มั่ว", ListQuery{Limit: 10, Cursor: "garbage"}, "INVALID_CURSOR"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			_, err := NewService(&fakeRepo{}).List(context.Background(), tt.query)
			testutil.RequireCode(t, err, tt.want)
		})
	}
}

func TestUpdate_ErrorMapping(t *testing.T) {
	_, err := NewService(&fakeRepo{updateErr: &seatsBelowBookedError{booked: 7}}).Update(context.Background(), 1, validInput())
	e := testutil.RequireCode(t, err, "SEATS_BELOW_BOOKED")
	assert.Equal(t, "มีผู้จองไปแล้ว 7 ที่ ลดจำนวนที่นั่งต่ำกว่านี้ไม่ได้", e.Message)

	_, err = NewService(&fakeRepo{updateErr: errNotFound}).Update(context.Background(), 1, validInput())
	assert.Same(t, ErrNotFound, err)
}

func TestDelete_ErrorMapping(t *testing.T) {
	assert.Same(t, ErrHasBookings, NewService(&fakeRepo{deleteErr: errHasBookings}).Delete(context.Background(), 1))
	assert.Same(t, ErrNotFound, NewService(&fakeRepo{deleteErr: errNotFound}).Delete(context.Background(), 1))
	assert.NoError(t, NewService(&fakeRepo{}).Delete(context.Background(), 1))
}

func TestEscapeLike(t *testing.T) {
	assert.Equal(t, `100\%`, escapeLike("100%"))
	assert.Equal(t, `a\_b`, escapeLike("a_b"))
	assert.Equal(t, `c:\\path`, escapeLike(`c:\path`))
}
