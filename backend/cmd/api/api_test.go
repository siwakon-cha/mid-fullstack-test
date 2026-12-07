package main

import (
	"bytes"
	"context"
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"log/slog"
	"math/rand/v2"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"net/url"
	"os"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/testcontainers/testcontainers-go"
	tcpostgres "github.com/testcontainers/testcontainers-go/modules/postgres"

	"event-ticket-booking/backend/internal/auth"
	"event-ticket-booking/backend/internal/config"
	"event-ticket-booking/backend/internal/db"
)

var (
	testServer *httptest.Server
	testPool   *pgxpool.Pool
	testTokens *auth.TokenManager
)

// Integration tests run against a real Postgres (testcontainers). Use `go test -short` to skip them.
func TestMain(m *testing.M) {
	flag.Parse()
	if testing.Short() {
		os.Exit(m.Run())
	}
	os.Exit(runWithPostgres(m))
}

// Fresh container per run: migrate + seed, then serve the production router.
func runWithPostgres(m *testing.M) int {
	ctx := context.Background()

	container, err := tcpostgres.Run(ctx, "postgres:17-alpine",
		tcpostgres.WithDatabase("ticket_test"),
		tcpostgres.WithUsername("test"),
		tcpostgres.WithPassword("test"),
		tcpostgres.BasicWaitStrategies(),
	)
	if err != nil {
		fmt.Println("start postgres container (Docker เปิดอยู่ไหม? หรือรัน go test -short เพื่อข้าม):", err)
		return 1
	}
	defer func() { _ = testcontainers.TerminateContainer(container) }()

	dsn, err := container.ConnectionString(ctx, "sslmode=disable")
	if err != nil {
		fmt.Println("connection string:", err)
		return 1
	}
	pool, err := db.Connect(ctx, dsn)
	if err != nil {
		fmt.Println("connect:", err)
		return 1
	}
	defer pool.Close()

	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	slog.SetDefault(logger)
	if err := db.Migrate(ctx, pool, logger); err != nil {
		fmt.Println("migrate:", err)
		return 1
	}

	cfg := config.Config{JWTSecret: []byte("integration-test-secret-32-bytes!!"), JWTTTL: time.Hour}
	testPool = pool
	testTokens = auth.NewTokenManager(cfg.JWTSecret, cfg.JWTTTL)
	testServer = httptest.NewServer(newRouter(pool, cfg, logger, "test-instance"))
	defer testServer.Close()

	return m.Run()
}

func requireDB(t *testing.T) {
	t.Helper()
	if testServer == nil {
		t.Skip("integration test: ข้ามเพราะรันด้วย -short")
	}
}

type client struct {
	t    *testing.T
	http *http.Client
}

func newClient(t *testing.T) *client {
	jar, _ := cookiejar.New(nil)
	return &client{t: t, http: &http.Client{Jar: jar}}
}

type response struct {
	Status int
	Body   map[string]any
	List   []any
}

func (r response) ErrorCode() string {
	if e, ok := r.Body["error"].(map[string]any); ok {
		s, _ := e["code"].(string)
		return s
	}
	return ""
}

func (c *client) do(method, path string, body any) response {
	c.t.Helper()
	var reader io.Reader
	if body != nil {
		b, err := json.Marshal(body)
		require.NoError(c.t, err)
		reader = bytes.NewReader(b)
	}
	req, err := http.NewRequest(method, testServer.URL+path, reader)
	require.NoError(c.t, err)
	req.Header.Set("Content-Type", "application/json")

	res, err := c.http.Do(req)
	require.NoError(c.t, err)
	defer res.Body.Close()

	out := response{Status: res.StatusCode}
	raw, _ := io.ReadAll(res.Body)
	if len(raw) > 0 && raw[0] == '[' {
		_ = json.Unmarshal(raw, &out.List)
	} else {
		_ = json.Unmarshal(raw, &out.Body)
	}
	return out
}

func (c *client) login(email, password string) *client {
	c.t.Helper()
	res := c.do("POST", "/api/auth/login", map[string]string{"email": email, "password": password})
	require.Equal(c.t, http.StatusOK, res.Status, "login %s: %v", email, res.Body)
	return c
}

func asAdmin(t *testing.T) *client { return newClient(t).login("admin@example.com", "Admin@1234") }
func asUser(t *testing.T) *client  { return newClient(t).login("user@example.com", "User@1234") }

func eventPayload(name string, seats int) map[string]any {
	start := time.Now().Add(48 * time.Hour).UTC()
	return map[string]any{
		"name": name, "description": "", "location": "Test Hall",
		"startsAt": start.Format(time.RFC3339), "endsAt": start.Add(2 * time.Hour).Format(time.RFC3339),
		"totalSeats": seats,
	}
}

func createEvent(t *testing.T, seats int) int64 {
	t.Helper()
	res := asAdmin(t).do("POST", "/api/events", eventPayload(fmt.Sprintf("Test %d", rand.IntN(1e9)), seats))
	require.Equal(t, http.StatusCreated, res.Status, res.Body)
	return int64(res.Body["id"].(float64))
}

func availableSeats(t *testing.T, eventID int64) int {
	t.Helper()
	var n int
	require.NoError(t, testPool.QueryRow(context.Background(),
		`SELECT available_seats FROM events WHERE id = $1`, eventID).Scan(&n))
	return n
}

func activeSeats(t *testing.T, eventID int64) int {
	t.Helper()
	var n int
	require.NoError(t, testPool.QueryRow(context.Background(),
		`SELECT COALESCE(SUM(quantity), 0) FROM bookings WHERE event_id = $1 AND status = 'active'`, eventID).Scan(&n))
	return n
}

func TestHealthAndInstanceHeader(t *testing.T) {
	requireDB(t)
	res, err := http.Get(testServer.URL + "/health")
	require.NoError(t, err)
	defer res.Body.Close()
	assert.Equal(t, http.StatusOK, res.StatusCode)
	assert.Equal(t, "test-instance", res.Header.Get("X-Instance-Id"))
}

func TestUnknownRouteReturnsJSON404(t *testing.T) {
	requireDB(t)
	res := newClient(t).do("GET", "/api/nope", nil)
	assert.Equal(t, http.StatusNotFound, res.Status)
	assert.Equal(t, "NOT_FOUND", res.ErrorCode())
}

func TestAuthFlow(t *testing.T) {
	requireDB(t)
	c := newClient(t)
	email := fmt.Sprintf("it%d@example.com", rand.IntN(1e9))
	body := map[string]any{"firstName": "Int", "lastName": "Test", "email": email, "password": "Password123"}

	t.Run("ส่ง role มาเองถูกปฏิเสธ (กัน mass assignment)", func(t *testing.T) {
		withRole := map[string]any{"role": "admin"}
		for k, v := range body {
			withRole[k] = v
		}
		res := c.do("POST", "/api/auth/register", withRole)
		assert.Equal(t, http.StatusBadRequest, res.Status)
	})

	t.Run("สมัครสำเร็จได้ role user และ login ให้ทันที", func(t *testing.T) {
		res := c.do("POST", "/api/auth/register", body)
		require.Equal(t, http.StatusCreated, res.Status, res.Body)
		assert.Equal(t, "user", res.Body["role"])
		assert.NotContains(t, res.Body, "passwordHash")

		me := c.do("GET", "/api/auth/me", nil)
		assert.Equal(t, http.StatusOK, me.Status)
		assert.Equal(t, email, me.Body["email"])
	})

	t.Run("อีเมลซ้ำ (ตัวพิมพ์ต่าง) → 409", func(t *testing.T) {
		dup := map[string]any{"firstName": "A", "lastName": "B", "email": strings.ToUpper(email), "password": "Password123"}
		res := newClient(t).do("POST", "/api/auth/register", dup)
		assert.Equal(t, http.StatusConflict, res.Status)
		assert.Equal(t, "EMAIL_TAKEN", res.ErrorCode())
	})

	t.Run("รหัสผิด → 401", func(t *testing.T) {
		res := newClient(t).do("POST", "/api/auth/login", map[string]string{"email": email, "password": "wrong-pass"})
		assert.Equal(t, http.StatusUnauthorized, res.Status)
		assert.Equal(t, "INVALID_CREDENTIALS", res.ErrorCode())
	})

	t.Run("logout แล้วเรียก /me ไม่ได้", func(t *testing.T) {
		assert.Equal(t, http.StatusNoContent, c.do("POST", "/api/auth/logout", nil).Status)
		assert.Equal(t, http.StatusUnauthorized, c.do("GET", "/api/auth/me", nil).Status)
	})
}

func TestAuthCookieIsHttpOnly(t *testing.T) {
	requireDB(t)
	b, _ := json.Marshal(map[string]string{"email": "user@example.com", "password": "User@1234"})
	res, err := http.Post(testServer.URL+"/api/auth/login", "application/json", bytes.NewReader(b))
	require.NoError(t, err)
	res.Body.Close()

	var ck *http.Cookie
	for _, c := range res.Cookies() {
		if c.Name == auth.CookieName {
			ck = c
		}
	}
	require.NotNil(t, ck, "ต้องตั้ง cookie access_token")
	assert.True(t, ck.HttpOnly, "JavaScript ต้องอ่าน token ไม่ได้ (กัน XSS ขโมย token)")
	assert.Equal(t, http.SameSiteLaxMode, ck.SameSite)
	assert.Greater(t, ck.MaxAge, 0)
}

func TestEventsPagination_NoDuplicatesAndSorted(t *testing.T) {
	requireDB(t)
	c := newClient(t)
	seen := map[float64]bool{}
	var prev time.Time
	cursor := ""

	for range 20 {
		path := "/api/events?limit=7"
		if cursor != "" {
			path += "&cursor=" + url.QueryEscape(cursor)
		}
		res := c.do("GET", path, nil)
		require.Equal(t, http.StatusOK, res.Status, res.Body)

		for _, it := range res.Body["items"].([]any) {
			e := it.(map[string]any)
			id := e["id"].(float64)
			require.False(t, seen[id], "event %v ซ้ำระหว่างหน้า", id)
			seen[id] = true

			start, err := time.Parse(time.RFC3339, e["startsAt"].(string))
			require.NoError(t, err)
			require.False(t, start.Before(prev), "ต้องเรียงตามเวลาเริ่ม")
			prev = start
		}
		next, _ := res.Body["nextCursor"].(string)
		if next == "" {
			break
		}
		cursor = next
	}
	assert.GreaterOrEqual(t, len(seen), 20, "ต้องเดินครบทุก event ใน seed")
}

func TestEventsSearch(t *testing.T) {
	requireDB(t)
	c := newClient(t)

	res := c.do("GET", "/api/events?q=JAZZ", nil)
	require.Equal(t, http.StatusOK, res.Status)
	items := res.Body["items"].([]any)
	require.NotEmpty(t, items, "ค้นหาไม่สนตัวพิมพ์")
	assert.Contains(t, items[0].(map[string]any)["name"], "Jazz")

	// "%" must match literally, not act as a LIKE wildcard.
	res = c.do("GET", "/api/events?q=%25", nil)
	assert.Empty(t, res.Body["items"])

	res = c.do("GET", "/api/events?q=ไม่มีอีเวนต์นี้แน่นอน", nil)
	assert.Equal(t, http.StatusOK, res.Status)
	assert.Empty(t, res.Body["items"])
	assert.Nil(t, res.Body["nextCursor"])
}

func TestEventsInvalidQuery(t *testing.T) {
	requireDB(t)
	for path, code := range map[string]string{
		"/api/events?limit=0":        "VALIDATION_ERROR",
		"/api/events?limit=abc":      "VALIDATION_ERROR",
		"/api/events?limit=500":      "VALIDATION_ERROR",
		"/api/events?cursor=garbage": "INVALID_CURSOR",
	} {
		res := newClient(t).do("GET", path, nil)
		assert.Equal(t, http.StatusBadRequest, res.Status, path)
		assert.Equal(t, code, res.ErrorCode(), path)
	}
}

func TestEventDetail(t *testing.T) {
	requireDB(t)
	id := createEvent(t, 25)
	res := newClient(t).do("GET", fmt.Sprintf("/api/events/%d", id), nil)
	require.Equal(t, http.StatusOK, res.Status)
	assert.EqualValues(t, 25, res.Body["availableSeats"])

	assert.Equal(t, http.StatusNotFound, newClient(t).do("GET", "/api/events/999999", nil).Status)
	assert.Equal(t, http.StatusNotFound, newClient(t).do("GET", "/api/events/abc", nil).Status)
}

func TestEventAdminAccess(t *testing.T) {
	requireDB(t)
	payload := eventPayload("Role Test", 10)

	assert.Equal(t, http.StatusUnauthorized, newClient(t).do("POST", "/api/events", payload).Status, "ไม่ login")
	assert.Equal(t, http.StatusForbidden, asUser(t).do("POST", "/api/events", payload).Status, "user ทั่วไป")

	res := asAdmin(t).do("POST", "/api/events", payload)
	require.Equal(t, http.StatusCreated, res.Status)
	assert.EqualValues(t, 10, res.Body["availableSeats"], "event ใหม่ available = total")
}

func TestEventAdminValidation(t *testing.T) {
	requireDB(t)
	res := asAdmin(t).do("POST", "/api/events", map[string]any{
		"name": "", "location": "", "startsAt": "bad", "endsAt": "bad", "totalSeats": 0,
	})
	require.Equal(t, http.StatusBadRequest, res.Status)
	details := res.Body["error"].(map[string]any)["details"].(map[string]any)
	for _, f := range []string{"name", "location", "startsAt", "endsAt", "totalSeats"} {
		assert.Contains(t, details, f)
	}
}

func TestEventAdminUpdate(t *testing.T) {
	requireDB(t)
	id := createEvent(t, 10)
	asUser(t).do("POST", fmt.Sprintf("/api/events/%d/bookings", id), map[string]int{"quantity": 4})
	admin := asAdmin(t)

	t.Run("เพิ่มที่นั่ง → available คำนวณใหม่จากที่จองไปแล้ว", func(t *testing.T) {
		res := admin.do("PUT", fmt.Sprintf("/api/events/%d", id), eventPayload("Updated", 20))
		require.Equal(t, http.StatusOK, res.Status, res.Body)
		assert.EqualValues(t, 20, res.Body["totalSeats"])
		assert.EqualValues(t, 16, res.Body["availableSeats"])
		assert.Equal(t, "Updated", res.Body["name"])
	})

	t.Run("ลดต่ำกว่าที่จองไปแล้ว → 409", func(t *testing.T) {
		res := admin.do("PUT", fmt.Sprintf("/api/events/%d", id), eventPayload("Updated", 3))
		assert.Equal(t, http.StatusConflict, res.Status)
		assert.Equal(t, "SEATS_BELOW_BOOKED", res.ErrorCode())
	})

	t.Run("event ที่มีการจองลบไม่ได้", func(t *testing.T) {
		res := admin.do("DELETE", fmt.Sprintf("/api/events/%d", id), nil)
		assert.Equal(t, http.StatusConflict, res.Status)
		assert.Equal(t, "EVENT_HAS_BOOKINGS", res.ErrorCode())
	})

	t.Run("event ที่ไม่มีการจองลบได้", func(t *testing.T) {
		fresh := createEvent(t, 5)
		assert.Equal(t, http.StatusNoContent, admin.do("DELETE", fmt.Sprintf("/api/events/%d", fresh), nil).Status)
		assert.Equal(t, http.StatusNotFound, admin.do("DELETE", fmt.Sprintf("/api/events/%d", fresh), nil).Status)
	})
}

func TestBookingFlow(t *testing.T) {
	requireDB(t)
	eventID := createEvent(t, 10)
	user := asUser(t)
	bookPath := fmt.Sprintf("/api/events/%d/bookings", eventID)

	res := user.do("POST", bookPath, map[string]int{"quantity": 3})
	require.Equal(t, http.StatusCreated, res.Status, res.Body)
	bookingID := int64(res.Body["id"].(float64))
	assert.Equal(t, 7, availableSeats(t, eventID), "จองแล้วที่นั่งต้องลด")

	t.Run("รวมกับที่จองไว้แล้วเกิน 4 → 409", func(t *testing.T) {
		res := user.do("POST", bookPath, map[string]int{"quantity": 2})
		assert.Equal(t, http.StatusConflict, res.Status)
		assert.Equal(t, "BOOKING_LIMIT_EXCEEDED", res.ErrorCode())
	})

	t.Run("quantity ผิดช่วง → 400", func(t *testing.T) {
		assert.Equal(t, http.StatusBadRequest, user.do("POST", bookPath, map[string]int{"quantity": 0}).Status)
		assert.Equal(t, http.StatusBadRequest, user.do("POST", bookPath, map[string]int{"quantity": 5}).Status)
	})

	t.Run("ไม่ login จองไม่ได้", func(t *testing.T) {
		assert.Equal(t, http.StatusUnauthorized, newClient(t).do("POST", bookPath, map[string]int{"quantity": 1}).Status)
	})

	t.Run("การจองของฉัน: ล่าสุดอยู่บนสุดและมีข้อมูล event", func(t *testing.T) {
		res := user.do("GET", "/api/me/bookings", nil)
		require.Equal(t, http.StatusOK, res.Status)
		first := res.List[0].(map[string]any)
		assert.EqualValues(t, bookingID, first["id"])
		assert.Equal(t, "active", first["status"])
		assert.EqualValues(t, eventID, first["event"].(map[string]any)["id"])
	})

	t.Run("คนอื่นยกเลิก booking ของเราไม่ได้ → 404 (กัน IDOR)", func(t *testing.T) {
		res := asAdmin(t).do("POST", fmt.Sprintf("/api/bookings/%d/cancel", bookingID), nil)
		assert.Equal(t, http.StatusNotFound, res.Status)
		assert.Equal(t, 7, availableSeats(t, eventID))
	})

	t.Run("ยกเลิกแล้วที่นั่งกลับมาว่าง", func(t *testing.T) {
		res := user.do("POST", fmt.Sprintf("/api/bookings/%d/cancel", bookingID), nil)
		require.Equal(t, http.StatusOK, res.Status, res.Body)
		assert.Equal(t, "cancelled", res.Body["status"])
		assert.NotNil(t, res.Body["cancelledAt"])
		assert.Equal(t, 10, availableSeats(t, eventID))
	})

	t.Run("ยกเลิกซ้ำ → 409", func(t *testing.T) {
		res := user.do("POST", fmt.Sprintf("/api/bookings/%d/cancel", bookingID), nil)
		assert.Equal(t, http.StatusConflict, res.Status)
		assert.Equal(t, "ALREADY_CANCELLED", res.ErrorCode())
	})

	t.Run("ยกเลิกแล้วโควตา 4 ที่กลับมาครบ", func(t *testing.T) {
		assert.Equal(t, http.StatusCreated, user.do("POST", bookPath, map[string]int{"quantity": 4}).Status)
	})
}

func TestBookingSoldOutAndStarted(t *testing.T) {
	requireDB(t)
	eventID := createEvent(t, 2)

	res := asUser(t).do("POST", fmt.Sprintf("/api/events/%d/bookings", eventID), map[string]int{"quantity": 3})
	assert.Equal(t, http.StatusConflict, res.Status)
	assert.Equal(t, "SOLD_OUT", res.ErrorCode())

	_, err := testPool.Exec(context.Background(),
		`UPDATE events SET starts_at = now() - interval '1 hour', ends_at = now() + interval '1 hour' WHERE id = $1`, eventID)
	require.NoError(t, err)
	res = asUser(t).do("POST", fmt.Sprintf("/api/events/%d/bookings", eventID), map[string]int{"quantity": 1})
	assert.Equal(t, http.StatusConflict, res.Status)
	assert.Equal(t, "EVENT_STARTED", res.ErrorCode())
}

func TestCancelAfterEventStarted(t *testing.T) {
	requireDB(t)
	eventID := createEvent(t, 10)
	user := asUser(t)
	res := user.do("POST", fmt.Sprintf("/api/events/%d/bookings", eventID), map[string]int{"quantity": 2})
	require.Equal(t, http.StatusCreated, res.Status)
	bookingID := int64(res.Body["id"].(float64))

	_, err := testPool.Exec(context.Background(),
		`UPDATE events SET starts_at = now() - interval '1 hour', ends_at = now() + interval '1 hour' WHERE id = $1`, eventID)
	require.NoError(t, err)

	res = user.do("POST", fmt.Sprintf("/api/bookings/%d/cancel", bookingID), nil)
	assert.Equal(t, http.StatusConflict, res.Status)
	assert.Equal(t, "EVENT_STARTED", res.ErrorCode())
	assert.Equal(t, 8, availableSeats(t, eventID), "ที่นั่งต้องไม่ถูกคืน")
	assert.Equal(t, 2, activeSeats(t, eventID), "booking ต้องยัง active")
}

// Insert users directly and sign tokens to skip slow bcrypt registration.
func insertUsers(t *testing.T, n int) []string {
	t.Helper()
	tokens := make([]string, n)
	for i := range tokens {
		var id int64
		require.NoError(t, testPool.QueryRow(context.Background(), `
			INSERT INTO users (first_name, last_name, email, password_hash)
			VALUES ('Load', 'Test', $1, 'x') RETURNING id`,
			fmt.Sprintf("load%d_%d@example.com", rand.IntN(1e9), i)).Scan(&id))
		tok, err := testTokens.Issue(id, auth.RoleUser)
		require.NoError(t, err)
		tokens[i] = tok
	}
	return tokens
}

// Every goroutine waits on `start`, then all requests fire at once.
func bookConcurrently(t *testing.T, eventID int64, tokens []string, qty int) map[int]int {
	t.Helper()
	var (
		wg     sync.WaitGroup
		mu     sync.Mutex
		counts = map[int]int{}
		start  = make(chan struct{})
	)
	for _, tok := range tokens {
		wg.Add(1)
		go func() {
			defer wg.Done()
			<-start
			req, _ := http.NewRequest("POST", fmt.Sprintf("%s/api/events/%d/bookings", testServer.URL, eventID),
				strings.NewReader(fmt.Sprintf(`{"quantity":%d}`, qty)))
			req.Header.Set("Content-Type", "application/json")
			req.AddCookie(&http.Cookie{Name: auth.CookieName, Value: tok})
			res, err := http.DefaultClient.Do(req)
			if err != nil {
				t.Error(err)
				return
			}
			res.Body.Close()
			mu.Lock()
			counts[res.StatusCode]++
			mu.Unlock()
		}()
	}
	close(start)
	wg.Wait()
	return counts
}

// Core requirement: 100 concurrent bookings on 10 seats must never overbook.
func TestConcurrentBooking_NoOverbooking(t *testing.T) {
	requireDB(t)
	const seats, users = 10, 100
	eventID := createEvent(t, seats)

	counts := bookConcurrently(t, eventID, insertUsers(t, users), 1)

	assert.Equal(t, map[int]int{http.StatusCreated: seats, http.StatusConflict: users - seats}, counts)
	assert.Equal(t, seats, activeSeats(t, eventID), "จำนวนที่จองใน DB ต้องเท่ากับที่นั่งพอดี")
	assert.Equal(t, 0, availableSeats(t, eventID))
}

func TestConcurrentBooking_MultiSeat(t *testing.T) {
	requireDB(t)
	eventID := createEvent(t, 50)

	counts := bookConcurrently(t, eventID, insertUsers(t, 100), 3)

	assert.Equal(t, 16, counts[http.StatusCreated])
	assert.Equal(t, 48, activeSeats(t, eventID))
	assert.Equal(t, 2, availableSeats(t, eventID))
}

// The 4-seats-per-user rule must hold under concurrent requests.
func TestConcurrentBooking_PerUserLimit(t *testing.T) {
	requireDB(t)
	eventID := createEvent(t, 100)
	tok := insertUsers(t, 1)[0]
	same := make([]string, 10)
	for i := range same {
		same[i] = tok
	}

	counts := bookConcurrently(t, eventID, same, 1)

	assert.Equal(t, map[int]int{http.StatusCreated: 4, http.StatusConflict: 6}, counts)
	assert.Equal(t, 96, availableSeats(t, eventID))
}

// Concurrent cancels of one booking must restore seats only once.
func TestConcurrentCancel_RestoresSeatsOnce(t *testing.T) {
	requireDB(t)
	eventID := createEvent(t, 10)
	user := asUser(t)
	res := user.do("POST", fmt.Sprintf("/api/events/%d/bookings", eventID), map[string]int{"quantity": 2})
	require.Equal(t, http.StatusCreated, res.Status)
	bookingID := int64(res.Body["id"].(float64))

	var wg sync.WaitGroup
	statuses := make(chan int, 5)
	for range 5 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			statuses <- user.do("POST", fmt.Sprintf("/api/bookings/%d/cancel", bookingID), nil).Status
		}()
	}
	wg.Wait()
	close(statuses)

	counts := map[int]int{}
	for s := range statuses {
		counts[s]++
	}
	assert.Equal(t, map[int]int{http.StatusOK: 1, http.StatusConflict: 4}, counts)
	assert.Equal(t, 10, availableSeats(t, eventID), "ต้องคืนแค่ 2 ที่ ไม่ใช่ 10")
}
