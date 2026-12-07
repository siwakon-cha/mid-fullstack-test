package auth

import (
	"strings"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

var testSecret = []byte("test-secret-at-least-32-bytes-long!!")

func TestToken_IssueAndParse(t *testing.T) {
	m := NewTokenManager(testSecret, time.Hour)
	tok, err := m.Issue(42, RoleAdmin)
	require.NoError(t, err)

	p, err := m.Parse(tok)
	require.NoError(t, err)
	assert.Equal(t, Principal{UserID: 42, Role: RoleAdmin}, p)
}

func signed(t *testing.T, method jwt.SigningMethod, key any, c claims) string {
	t.Helper()
	s, err := jwt.NewWithClaims(method, c).SignedString(key)
	require.NoError(t, err)
	return s
}

func TestToken_Rejects(t *testing.T) {
	m := NewTokenManager(testSecret, time.Hour)
	valid, _ := m.Issue(1, RoleUser)
	inAnHour := jwt.NewNumericDate(time.Now().Add(time.Hour))
	parts := strings.Split(valid, ".")

	cases := map[string]string{
		"หมดอายุแล้ว": must(NewTokenManager(testSecret, -time.Minute).Issue(1, RoleUser)),
		"คนละ secret": must(NewTokenManager([]byte("another-secret-another-secret-123"), time.Hour).Issue(1, RoleUser)),

		"เซ็นด้วย HS512": signed(t, jwt.SigningMethodHS512, testSecret, claims{Role: RoleAdmin,
			RegisteredClaims: jwt.RegisteredClaims{Subject: "1", ExpiresAt: inAnHour}}),

		"alg none": signed(t, jwt.SigningMethodNone, jwt.UnsafeAllowNoneSignatureType, claims{Role: RoleAdmin,
			RegisteredClaims: jwt.RegisteredClaims{Subject: "1", ExpiresAt: inAnHour}}),

		"ไม่มี exp": signed(t, jwt.SigningMethodHS256, testSecret, claims{Role: RoleUser,
			RegisteredClaims: jwt.RegisteredClaims{Subject: "1"}}),
		"role ไม่รู้จัก": signed(t, jwt.SigningMethodHS256, testSecret, claims{Role: "superuser",
			RegisteredClaims: jwt.RegisteredClaims{Subject: "1", ExpiresAt: inAnHour}}),
		"subject ไม่ใช่ตัวเลข": signed(t, jwt.SigningMethodHS256, testSecret, claims{Role: RoleUser,
			RegisteredClaims: jwt.RegisteredClaims{Subject: "abc", ExpiresAt: inAnHour}}),

		"payload ถูกแก้": parts[0] + "." + parts[1] + "x." + parts[2],
		"string ว่าง":    "",
		"ไม่ใช่ JWT":     "hello",
	}
	for name, tok := range cases {
		_, err := m.Parse(tok)
		assert.ErrorIs(t, err, ErrInvalidToken, name)
	}
}

func must(s string, err error) string {
	if err != nil {
		panic(err)
	}
	return s
}

func TestPassword(t *testing.T) {
	hash, err := HashPassword("Password123")
	require.NoError(t, err)

	assert.NotEqual(t, "Password123", hash)
	assert.True(t, strings.HasPrefix(hash, "$2a$10$"), "ต้องเป็น bcrypt cost 10 แบบเดียวกับ pgcrypto ใน seed")
	assert.True(t, CheckPassword(hash, "Password123"))
	assert.False(t, CheckPassword(hash, "password123"), "ตัวพิมพ์ต่างต้องไม่ผ่าน")
}
