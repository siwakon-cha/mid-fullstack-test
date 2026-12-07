package main

import (
	"context"
	"log/slog"
	"net/http"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"event-ticket-booking/backend/internal/auth"
	"event-ticket-booking/backend/internal/booking"
	"event-ticket-booking/backend/internal/config"
	"event-ticket-booking/backend/internal/docs"
	"event-ticket-booking/backend/internal/event"
	"event-ticket-booking/backend/internal/httpx"
	"event-ticket-booking/backend/internal/middleware"
)

func newRouter(pool *pgxpool.Pool, cfg config.Config, logger *slog.Logger, instanceID string) http.Handler {
	mux := http.NewServeMux()

	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		pingCtx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
		defer cancel()
		if err := pool.Ping(pingCtx); err != nil {
			httpx.WriteJSON(w, http.StatusServiceUnavailable, map[string]string{"status": "unavailable"})
			return
		}
		httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})

	// ───── API docs ─────
	docs.Register(mux)

	// ───── Auth ─────
	tokens := auth.NewTokenManager(cfg.JWTSecret, cfg.JWTTTL)
	authSvc := auth.NewService(auth.NewRepository(pool), tokens)
	authHandler := auth.NewHandler(authSvc, cfg.CookieSecure, cfg.JWTTTL)

	requireAuth := auth.RequireAuth(tokens)
	requireAdmin := func(h http.Handler) http.Handler { return requireAuth(auth.RequireAdmin(h)) }

	mux.Handle("POST /api/auth/register", httpx.Handle(authHandler.Register))
	mux.Handle("POST /api/auth/login", httpx.Handle(authHandler.Login))
	mux.Handle("POST /api/auth/logout", httpx.Handle(authHandler.Logout))
	mux.Handle("GET /api/auth/me", requireAuth(httpx.Handle(authHandler.Me)))

	// ───── Events ─────
	eventHandler := event.NewHandler(event.NewService(event.NewRepository(pool)))
	mux.Handle("GET /api/events", httpx.Handle(eventHandler.List))
	mux.Handle("GET /api/events/{id}", httpx.Handle(eventHandler.Get))
	mux.Handle("POST /api/events", requireAdmin(httpx.Handle(eventHandler.Create)))
	mux.Handle("PUT /api/events/{id}", requireAdmin(httpx.Handle(eventHandler.Update)))
	mux.Handle("DELETE /api/events/{id}", requireAdmin(httpx.Handle(eventHandler.Delete)))

	// ───── Bookings ─────
	bookingHandler := booking.NewHandler(booking.NewService(booking.NewRepository(pool)))
	mux.Handle("POST /api/events/{id}/bookings", requireAuth(httpx.Handle(bookingHandler.Create)))
	mux.Handle("GET /api/me/bookings", requireAuth(httpx.Handle(bookingHandler.ListMine)))
	mux.Handle("POST /api/bookings/{id}/cancel", requireAuth(httpx.Handle(bookingHandler.Cancel)))

	// path not match route reponse → 404 on JSON
	mux.Handle("/", httpx.Handle(func(w http.ResponseWriter, r *http.Request) error {
		return httpx.ErrNotFound
	}))

	// Recover
	return middleware.Chain(mux, middleware.Recover(logger), middleware.Logger(logger), middleware.InstanceID(instanceID))
}
