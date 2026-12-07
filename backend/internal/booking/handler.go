package booking

import (
	"net/http"

	"event-ticket-booking/backend/internal/auth"
	"event-ticket-booking/backend/internal/httpx"
)

type Handler struct {
	svc *Service
}

func NewHandler(svc *Service) *Handler {
	return &Handler{svc: svc}
}

func currentUserID(r *http.Request) (int64, error) {
	p, ok := auth.PrincipalFrom(r.Context())
	if !ok {
		return 0, httpx.ErrUnauthorized
	}
	return p.UserID, nil
}

// POST /api/events/{id}/bookings  body: {"quantity": 2}
func (h *Handler) Create(w http.ResponseWriter, r *http.Request) error {
	userID, err := currentUserID(r)
	if err != nil {
		return err
	}
	eventID, err := httpx.PathID(r, "id")
	if err != nil {
		return ErrEventNotFound
	}
	var in CreateInput
	if err := httpx.DecodeJSON(w, r, &in); err != nil {
		return err
	}
	b, err := h.svc.Create(r.Context(), userID, eventID, in)
	if err != nil {
		return err
	}
	httpx.WriteJSON(w, http.StatusCreated, b)
	return nil
}

// GET /api/me/bookings
func (h *Handler) ListMine(w http.ResponseWriter, r *http.Request) error {
	userID, err := currentUserID(r)
	if err != nil {
		return err
	}
	items, err := h.svc.ListMine(r.Context(), userID)
	if err != nil {
		return err
	}
	if items == nil {
		items = []Booking{}
	}
	httpx.WriteJSON(w, http.StatusOK, items)
	return nil
}

// POST /api/bookings/{id}/cancel
func (h *Handler) Cancel(w http.ResponseWriter, r *http.Request) error {
	userID, err := currentUserID(r)
	if err != nil {
		return err
	}
	bookingID, err := httpx.PathID(r, "id")
	if err != nil {
		return ErrBookingNotFound
	}
	b, err := h.svc.Cancel(r.Context(), userID, bookingID)
	if err != nil {
		return err
	}
	httpx.WriteJSON(w, http.StatusOK, b)
	return nil
}
