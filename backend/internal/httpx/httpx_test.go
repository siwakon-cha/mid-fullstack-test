package httpx

import (
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

type payload struct {
	Email string `json:"email"`
}

func decode(body string) (payload, error) {
	var p payload
	r := httptest.NewRequest(http.MethodPost, "/", strings.NewReader(body))
	err := DecodeJSON(httptest.NewRecorder(), r, &p)
	return p, err
}

func TestDecodeJSON(t *testing.T) {
	p, err := decode(`{"email":"a@b.com"}`)
	require.NoError(t, err)
	assert.Equal(t, "a@b.com", p.Email)

	tests := map[string]struct {
		body string
		code string
	}{

		"มี field แปลกปลอม": {`{"email":"a@b.com","role":"admin"}`, "INVALID_JSON"},
		"body ว่าง":         {``, "INVALID_JSON"},
		"JSON พัง":          {`{"email":`, "INVALID_JSON"},
		"มี JSON 2 ก้อน":    {`{"email":"a"}{"email":"b"}`, "INVALID_JSON"},
		"ใหญ่เกิน 1 MB":     {`{"email":"` + strings.Repeat("a", 1<<20) + `"}`, "PAYLOAD_TOO_LARGE"},
		"ชนิดข้อมูลไม่ตรง":  {`{"email":123}`, "INVALID_JSON"},
	}
	for name, tt := range tests {
		t.Run(name, func(t *testing.T) {
			_, err := decode(tt.body)
			var e *Error
			require.True(t, errors.As(err, &e))
			assert.Equal(t, tt.code, e.Code)
		})
	}
}

func errorBody(t *testing.T, rec *httptest.ResponseRecorder) map[string]any {
	t.Helper()
	var body map[string]any
	require.NoError(t, json.Unmarshal(rec.Body.Bytes(), &body))
	return body["error"].(map[string]any)
}

func TestWriteError_AppError(t *testing.T) {
	rec := httptest.NewRecorder()
	WriteError(rec, httptest.NewRequest(http.MethodGet, "/", nil), ValidationError(map[string]string{"email": "ผิด"}))

	assert.Equal(t, http.StatusBadRequest, rec.Code)
	assert.Contains(t, rec.Header().Get("Content-Type"), "application/json")
	e := errorBody(t, rec)
	assert.Equal(t, "VALIDATION_ERROR", e["code"])
	assert.Equal(t, map[string]any{"email": "ผิด"}, e["details"])
}

func TestWriteError_UnknownErrorHidesDetails(t *testing.T) {
	rec := httptest.NewRecorder()
	WriteError(rec, httptest.NewRequest(http.MethodGet, "/", nil), errors.New("pq: connection refused at 10.0.0.5"))

	assert.Equal(t, http.StatusInternalServerError, rec.Code)
	e := errorBody(t, rec)
	assert.Equal(t, "INTERNAL_ERROR", e["code"])
	assert.NotContains(t, rec.Body.String(), "10.0.0.5")
	assert.NotContains(t, e, "details")
}

func TestPathID(t *testing.T) {
	for raw, ok := range map[string]bool{"1": true, "42": true, "0": false, "-1": false, "abc": false, "1.5": false} {
		r := httptest.NewRequest(http.MethodGet, "/", nil)
		r.SetPathValue("id", raw)
		_, err := PathID(r, "id")
		assert.Equal(t, ok, err == nil, "id=%q", raw)
	}
}

func TestFieldErrors_KeepsFirstMessagePerField(t *testing.T) {
	fe := FieldErrors{}
	fe.Check(true, "name", "ไม่ควรถูกเก็บ")
	assert.NoError(t, fe.Err())

	fe.Check(false, "password", "สั้นเกินไป")
	fe.Check(false, "password", "ยาวเกินไป")
	var e *Error
	require.True(t, errors.As(fe.Err(), &e))
	assert.Equal(t, map[string]string{"password": "สั้นเกินไป"}, e.Details)
}
