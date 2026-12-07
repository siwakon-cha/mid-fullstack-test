package testutil

import (
	"errors"
	"testing"

	"github.com/stretchr/testify/require"

	"event-ticket-booking/backend/internal/httpx"
)

func AppError(t *testing.T, err error) *httpx.Error {
	t.Helper()
	var e *httpx.Error
	require.True(t, errors.As(err, &e), "ต้องเป็น *httpx.Error แต่ได้ %T: %v", err, err)
	return e
}

func RequireCode(t *testing.T, err error, code string) *httpx.Error {
	t.Helper()
	e := AppError(t, err)
	require.Equal(t, code, e.Code, "message: %s", e.Message)
	return e
}
