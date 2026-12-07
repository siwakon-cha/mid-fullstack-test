package middleware

import (
	"log/slog"
	"net/http"
	"runtime/debug"
	"time"

	"event-ticket-booking/backend/internal/httpx"
)

// Chain wrap middleware: Chain(h, A, B) ได้ A(B(h)) => A => B = h
func Chain(h http.Handler, mws ...func(http.Handler) http.Handler) http.Handler {
	for i := len(mws) - 1; i >= 0; i-- {
		h = mws[i](h)
	}
	return h
}

func InstanceID(id string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("X-Instance-Id", id)
			next.ServeHTTP(w, r)
		})
	}
}

// statusRecorder remember status code for log because http.ResponseWriter
type statusRecorder struct {
	http.ResponseWriter
	status int
}

func (s *statusRecorder) WriteHeader(code int) {
	s.status = code
	s.ResponseWriter.WriteHeader(code)
}

func Logger(logger *slog.Logger) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if r.URL.Path == "/health" { // docker เรียกทุก 10 วินาที ถ้า log ไว้ด้วย log จะรกเปล่าๆ
				next.ServeHTTP(w, r)
				return
			}
			start := time.Now()
			rec := &statusRecorder{ResponseWriter: w, status: http.StatusOK}
			next.ServeHTTP(rec, r)
			logger.Info("http request",
				"method", r.Method,
				"path", r.URL.Path, // log path not log body because maybe have secret data within body
				"status", rec.status,
				"duration_ms", time.Since(start).Milliseconds())
		})
	}
}

// Recover: if handler panic to response -> 500 format JSON not disconnection and log stack for debug.
func Recover(logger *slog.Logger) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			defer func() {
				if rec := recover(); rec != nil {
					if rec == http.ErrAbortHandler {
						panic(rec)
					}
					logger.Error("panic recovered", "panic", rec, "stack", string(debug.Stack()))
					httpx.WriteError(w, r, httpx.ErrInternal)
				}
			}()
			next.ServeHTTP(w, r)
		})
	}
}
