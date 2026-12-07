package httpx

import (
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
)

const maxBodyBytes = 1 << 20 // 1 MB ( client_max_body_size of nginx)

func WriteJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if v == nil {
		return
	}
	if err := json.NewEncoder(w).Encode(v); err != nil {
		slog.Error("write json response", "error", err)
	}
}

// DecodeJSON with body is format of JSON object only.
func DecodeJSON(w http.ResponseWriter, r *http.Request, dst any) error {
	r.Body = http.MaxBytesReader(w, r.Body, maxBodyBytes)

	dec := json.NewDecoder(r.Body)
	// protect mismatch filed name or inject {"role":"admin"} when register
	dec.DisallowUnknownFields()

	if err := dec.Decode(dst); err != nil {
		var maxErr *http.MaxBytesError
		switch {
		case errors.As(err, &maxErr):
			return NewError(http.StatusRequestEntityTooLarge, "PAYLOAD_TOO_LARGE", "ข้อมูลมีขนาดใหญ่เกินไป")
		case errors.Is(err, io.EOF):
			return NewError(http.StatusBadRequest, "INVALID_JSON", "ไม่พบข้อมูลใน request body")
		default:
			return NewError(http.StatusBadRequest, "INVALID_JSON", "รูปแบบ JSON ไม่ถูกต้อง")
		}
	}
	if dec.More() {
		return NewError(http.StatusBadRequest, "INVALID_JSON", "request body ต้องมี JSON object เดียว")
	}
	return nil
}
