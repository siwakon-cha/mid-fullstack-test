package auth

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"

	"event-ticket-booking/backend/internal/httpx"
)

var echoRole = http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
	p, _ := PrincipalFrom(r.Context())
	httpx.WriteJSON(w, http.StatusOK, map[string]string{"role": string(p.Role)})
})

func requestWithToken(token string) *http.Request {
	r := httptest.NewRequest(http.MethodGet, "/", nil)
	if token != "" {
		r.AddCookie(&http.Cookie{Name: CookieName, Value: token})
	}
	return r
}

func TestRequireAuthAndAdmin(t *testing.T) {
	tokens := NewTokenManager(testSecret, time.Hour)
	userTok, _ := tokens.Issue(1, RoleUser)
	adminTok, _ := tokens.Issue(2, RoleAdmin)

	authOnly := RequireAuth(tokens)(echoRole)
	adminOnly := RequireAuth(tokens)(RequireAdmin(echoRole))

	tests := []struct {
		name    string
		handler http.Handler
		token   string
		want    int
	}{
		{"ไม่มี cookie", authOnly, "", http.StatusUnauthorized},
		{"token ปลอม", authOnly, "garbage", http.StatusUnauthorized},
		{"user เข้าหน้าที่ต้อง login", authOnly, userTok, http.StatusOK},
		{"user เข้าหน้า admin → 403 (login แล้วแต่ไม่มีสิทธิ์)", adminOnly, userTok, http.StatusForbidden},
		{"admin เข้าหน้า admin", adminOnly, adminTok, http.StatusOK},
		{"ไม่ login เข้าหน้า admin → 401", adminOnly, "", http.StatusUnauthorized},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := httptest.NewRecorder()
			tt.handler.ServeHTTP(rec, requestWithToken(tt.token))
			assert.Equal(t, tt.want, rec.Code, rec.Body.String())
		})
	}
}
