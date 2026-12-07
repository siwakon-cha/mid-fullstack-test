package auth

import (
	"net/http"
	"time"

	"event-ticket-booking/backend/internal/httpx"
)

type Handler struct {
	svc          *Service
	cookieSecure bool
	cookieTTL    time.Duration
}

func NewHandler(svc *Service, cookieSecure bool, cookieTTL time.Duration) *Handler {
	return &Handler{svc: svc, cookieSecure: cookieSecure, cookieTTL: cookieTTL}
}

func (h *Handler) Register(w http.ResponseWriter, r *http.Request) error {
	var in RegisterInput
	if err := httpx.DecodeJSON(w, r, &in); err != nil {
		return err
	}
	user, token, err := h.svc.Register(r.Context(), in)
	if err != nil {
		return err
	}
	h.setTokenCookie(w, token, int(h.cookieTTL.Seconds()))
	httpx.WriteJSON(w, http.StatusCreated, user)
	return nil
}

func (h *Handler) Login(w http.ResponseWriter, r *http.Request) error {
	var in LoginInput
	if err := httpx.DecodeJSON(w, r, &in); err != nil {
		return err
	}
	user, token, err := h.svc.Login(r.Context(), in)
	if err != nil {
		return err
	}
	h.setTokenCookie(w, token, int(h.cookieTTL.Seconds()))
	httpx.WriteJSON(w, http.StatusOK, user)
	return nil
}

// Logout set MaxAge = -1 for hook browser delete cookie
func (h *Handler) Logout(w http.ResponseWriter, r *http.Request) error {
	h.setTokenCookie(w, "", -1)
	w.WriteHeader(http.StatusNoContent)
	return nil
}

func (h *Handler) Me(w http.ResponseWriter, r *http.Request) error {
	p, ok := PrincipalFrom(r.Context())
	if !ok {
		return httpx.ErrUnauthorized
	}
	user, err := h.svc.Me(r.Context(), p.UserID)
	if err != nil {
		return err
	}
	httpx.WriteJSON(w, http.StatusOK, user)
	return nil
}

func (h *Handler) setTokenCookie(w http.ResponseWriter, token string, maxAge int) {
	http.SetCookie(w, &http.Cookie{
		Name:     CookieName,
		Value:    token,
		Path:     "/",
		MaxAge:   maxAge,
		HttpOnly: true,                 // for protect XSS
		Secure:   h.cookieSecure,       // true when HTTPS (production)
		SameSite: http.SameSiteLaxMode, // not set cookie protect case CSRF
	})
}
