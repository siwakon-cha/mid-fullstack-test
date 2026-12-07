package docs

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func serve(t *testing.T, path string) *httptest.ResponseRecorder {
	t.Helper()
	mux := http.NewServeMux()
	Register(mux)
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest("GET", path, nil))
	return rec
}

func TestSwaggerUI(t *testing.T) {
	rec := serve(t, "/swagger/")

	require.Equal(t, http.StatusOK, rec.Code)
	assert.Contains(t, rec.Header().Get("Content-Type"), "text/html")
	assert.Contains(t, rec.Body.String(), "SwaggerUIBundle")
	assert.Contains(t, rec.Body.String(), `"/swagger/openapi.yaml"`, "UI ต้องโหลด spec จาก path ที่ server เสิร์ฟจริง")
}

func TestSwaggerRedirect(t *testing.T) {
	rec := serve(t, "/swagger")
	assert.Equal(t, http.StatusMovedPermanently, rec.Code)
	assert.Equal(t, "/swagger/", rec.Header().Get("Location"))
}

func TestOpenAPISpec(t *testing.T) {
	rec := serve(t, "/swagger/openapi.yaml")

	require.Equal(t, http.StatusOK, rec.Code)
	assert.Equal(t, "application/yaml", rec.Header().Get("Content-Type"))

	spec := rec.Body.String()
	assert.Contains(t, spec, "openapi:")

	// Every route in router.go must be documented.
	for _, path := range []string{
		"/api/auth/register:",
		"/api/auth/login:",
		"/api/auth/logout:",
		"/api/auth/me:",
		"/api/events:",
		"/api/events/{id}:",
		"/api/events/{id}/bookings:",
		"/api/me/bookings:",
		"/api/bookings/{id}/cancel:",
	} {
		assert.Contains(t, spec, path)
	}
}
