package httpx

import (
	"errors"
	"log/slog"
	"net/http"
)

// Error for response to client by status and code
type Error struct {
	Status  int
	Code    string
	Message string
	Details map[string]string
}

func (e *Error) Error() string { return e.Code + ": " + e.Message }

func NewError(status int, code, message string) *Error {
	return &Error{Status: status, Code: code, Message: message}
}

var (
	ErrUnauthorized = NewError(http.StatusUnauthorized, "UNAUTHORIZED", "กรุณาเข้าสู่ระบบ")
	ErrForbidden    = NewError(http.StatusForbidden, "FORBIDDEN", "คุณไม่มีสิทธิ์ทำรายการนี้")
	ErrNotFound     = NewError(http.StatusNotFound, "NOT_FOUND", "ไม่พบข้อมูลที่ต้องการ")
	ErrInternal     = NewError(http.StatusInternalServerError, "INTERNAL_ERROR", "เกิดข้อผิดพลาดในระบบ กรุณาลองใหม่อีกครั้ง")
)

func ValidationError(details map[string]string) *Error {
	return &Error{
		Status:  http.StatusBadRequest,
		Code:    "VALIDATION_ERROR",
		Message: "ข้อมูลไม่ถูกต้อง",
		Details: details,
	}
}

type errorResponse struct {
	Error errorPayload `json:"error"`
}

type errorPayload struct {
	Code    string            `json:"code"`
	Message string            `json:"message"`
	Details map[string]string `json:"details,omitempty"`
}

// WriteError: point of response to client all of db error
func WriteError(w http.ResponseWriter, r *http.Request, err error) {
	var appErr *Error
	if !errors.As(err, &appErr) {
		slog.ErrorContext(r.Context(), "unhandled error",
			"error", err, "method", r.Method, "path", r.URL.Path)
		appErr = ErrInternal
	}
	WriteJSON(w, appErr.Status, errorResponse{Error: errorPayload{
		Code:    appErr.Code,
		Message: appErr.Message,
		Details: appErr.Details,
	}})
}
