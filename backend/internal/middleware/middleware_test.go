package middleware

import (
	"bytes"
	"encoding/json"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// JSON logger writing to a buffer so tests can inspect log output.
func newLogger() (*slog.Logger, *bytes.Buffer) {
	var buf bytes.Buffer
	return slog.New(slog.NewJSONHandler(&buf, nil)), &buf
}

func decodeLog(t *testing.T, buf *bytes.Buffer) map[string]any {
	t.Helper()
	var entry map[string]any
	require.NoError(t, json.Unmarshal(buf.Bytes(), &entry), "log: %s", buf.String())
	return entry
}

func TestChain_RunsInOrder(t *testing.T) {
	var order []string
	mw := func(name string) func(http.Handler) http.Handler {
		return func(next http.Handler) http.Handler {
			return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				order = append(order, name)
				next.ServeHTTP(w, r)
			})
		}
	}
	h := Chain(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
		order = append(order, "handler")
	}), mw("A"), mw("B"))

	h.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest("GET", "/", nil))

	assert.Equal(t, []string{"A", "B", "handler"}, order)
}

func TestInstanceID_SetsHeader(t *testing.T) {
	h := InstanceID("backend-1")(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {}))
	rec := httptest.NewRecorder()

	h.ServeHTTP(rec, httptest.NewRequest("GET", "/api/events", nil))

	assert.Equal(t, "backend-1", rec.Header().Get("X-Instance-Id"))
}

func TestLogger(t *testing.T) {
	t.Run("log method, path, status ที่ handler ตอบจริง", func(t *testing.T) {
		logger, buf := newLogger()
		h := Logger(logger)(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			w.WriteHeader(http.StatusConflict)
		}))

		h.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest("POST", "/api/events/1/bookings?x=1", nil))

		entry := decodeLog(t, buf)
		assert.Equal(t, "http request", entry["msg"])
		assert.Equal(t, "POST", entry["method"])
		assert.Equal(t, "/api/events/1/bookings", entry["path"], "ไม่ log query string")
		assert.EqualValues(t, http.StatusConflict, entry["status"])
		assert.Contains(t, entry, "duration_ms")
	})

	t.Run("handler ไม่เรียก WriteHeader → status 200", func(t *testing.T) {
		logger, buf := newLogger()
		h := Logger(logger)(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			_, _ = w.Write([]byte("ok"))
		}))

		h.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest("GET", "/api/events", nil))

		assert.EqualValues(t, http.StatusOK, decodeLog(t, buf)["status"])
	})

	t.Run("ไม่ log /health (docker เรียกทุก 10 วินาที)", func(t *testing.T) {
		logger, buf := newLogger()
		called := false
		h := Logger(logger)(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { called = true }))

		h.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest("GET", "/health", nil))

		assert.True(t, called, "ยังต้องส่งต่อให้ handler")
		assert.Empty(t, buf.String())
	})
}

func TestRecover(t *testing.T) {
	t.Run("handler panic → ตอบ 500 JSON และ log stack แทนที่ server จะตัดการเชื่อมต่อ", func(t *testing.T) {
		logger, buf := newLogger()
		h := Recover(logger)(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
			panic("boom")
		}))
		rec := httptest.NewRecorder()

		h.ServeHTTP(rec, httptest.NewRequest("GET", "/api/events", nil))

		assert.Equal(t, http.StatusInternalServerError, rec.Code)
		var body map[string]map[string]any
		require.NoError(t, json.Unmarshal(rec.Body.Bytes(), &body))
		assert.Equal(t, "INTERNAL_ERROR", body["error"]["code"])
		assert.NotContains(t, rec.Body.String(), "boom", "ห้ามส่งรายละเอียด panic ให้ client")

		entry := decodeLog(t, buf)
		assert.Equal(t, "panic recovered", entry["msg"])
		assert.Equal(t, "boom", entry["panic"])
		assert.NotEmpty(t, entry["stack"])
	})

	t.Run("ไม่มี panic → ผ่านไปตามปกติ", func(t *testing.T) {
		logger, buf := newLogger()
		h := Recover(logger)(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			w.WriteHeader(http.StatusNoContent)
		}))
		rec := httptest.NewRecorder()

		h.ServeHTTP(rec, httptest.NewRequest("DELETE", "/api/events/1", nil))

		assert.Equal(t, http.StatusNoContent, rec.Code)
		assert.Empty(t, buf.String())
	})

	t.Run("http.ErrAbortHandler → panic ต่อ (เป็นสัญญาณให้ net/http ตัดการเชื่อมต่อโดยตั้งใจ)", func(t *testing.T) {
		logger, _ := newLogger()
		h := Recover(logger)(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
			panic(http.ErrAbortHandler)
		}))

		assert.PanicsWithValue(t, http.ErrAbortHandler, func() {
			h.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest("GET", "/", nil))
		})
	})
}
