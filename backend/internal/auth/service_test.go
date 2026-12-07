package auth

import (
	"context"
	"strings"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"event-ticket-booking/backend/internal/testutil"
)

type fakeUsers struct {
	byEmail map[string]userRecord
	created RegisterInput
}

func newFakeUsers() *fakeUsers { return &fakeUsers{byEmail: map[string]userRecord{}} }

func (f *fakeUsers) Create(_ context.Context, in RegisterInput, hash string) (userRecord, error) {
	if _, ok := f.byEmail[in.Email]; ok {
		return userRecord{}, errEmailExists
	}
	f.created = in
	rec := userRecord{User: User{ID: int64(len(f.byEmail) + 1), Email: in.Email, Role: RoleUser}, PasswordHash: hash}
	f.byEmail[in.Email] = rec
	return rec, nil
}

func (f *fakeUsers) FindByEmail(_ context.Context, email string) (userRecord, error) {
	if rec, ok := f.byEmail[email]; ok {
		return rec, nil
	}
	return userRecord{}, errUserNotFound
}

func (f *fakeUsers) FindByID(_ context.Context, id int64) (userRecord, error) {
	for _, rec := range f.byEmail {
		if rec.ID == id {
			return rec, nil
		}
	}
	return userRecord{}, errUserNotFound
}

func newTestService(users UserRepository) *Service {
	return NewService(users, NewTokenManager(testSecret, time.Hour))
}

var validRegister = RegisterInput{FirstName: "Somchai", LastName: "Jaidee", Email: "somchai@example.com", Password: "Password123"}

func TestRegister_NormalizesInputAndIssuesToken(t *testing.T) {
	users := newFakeUsers()
	in := validRegister
	in.FirstName, in.Email = "  Somchai ", "  SomChai@Example.COM "

	u, tok, err := newTestService(users).Register(context.Background(), in)
	require.NoError(t, err)

	assert.Equal(t, "somchai@example.com", users.created.Email)
	assert.Equal(t, "Somchai", users.created.FirstName)
	assert.Equal(t, RoleUser, u.Role)

	p, err := NewTokenManager(testSecret, time.Hour).Parse(tok)
	require.NoError(t, err, "token ที่ได้ต้องใช้งานได้จริง")
	assert.Equal(t, u.ID, p.UserID)
}

func TestRegister_Validation(t *testing.T) {
	tests := map[string]struct {
		modify func(*RegisterInput)
		field  string
	}{
		"อีเมลผิดรูปแบบ":     {func(in *RegisterInput) { in.Email = "not-email" }, "email"},
		"อีเมลแบบมีชื่อ":     {func(in *RegisterInput) { in.Email = "Bob <bob@x.com>" }, "email"},
		"รหัสสั้นกว่า 8":     {func(in *RegisterInput) { in.Password = "short" }, "password"},
		"รหัสเกิน 72 ไบต์":   {func(in *RegisterInput) { in.Password = strings.Repeat("ก", 25) }, "password"},
		"ไม่มีชื่อ":          {func(in *RegisterInput) { in.FirstName = " " }, "firstName"},
		"นามสกุลยาวเกิน 100": {func(in *RegisterInput) { in.LastName = strings.Repeat("a", 101) }, "lastName"},
	}
	for name, tt := range tests {
		t.Run(name, func(t *testing.T) {
			in := validRegister
			tt.modify(&in)
			_, _, err := newTestService(newFakeUsers()).Register(context.Background(), in)
			e := testutil.RequireCode(t, err, "VALIDATION_ERROR")
			assert.Contains(t, e.Details, tt.field)
		})
	}
}

func TestRegister_DuplicateEmailIgnoresCase(t *testing.T) {
	svc := newTestService(newFakeUsers())
	_, _, err := svc.Register(context.Background(), validRegister)
	require.NoError(t, err)

	dup := validRegister
	dup.Email = "SOMCHAI@example.com"
	_, _, err = svc.Register(context.Background(), dup)
	assert.Same(t, ErrEmailTaken, err)
}

func TestLogin(t *testing.T) {
	svc := newTestService(newFakeUsers())
	_, _, err := svc.Register(context.Background(), validRegister)
	require.NoError(t, err)

	t.Run("อีเมลไม่สนตัวพิมพ์และช่องว่าง", func(t *testing.T) {
		u, tok, err := svc.Login(context.Background(), LoginInput{Email: " SOMCHAI@example.com ", Password: "Password123"})
		require.NoError(t, err)
		assert.Equal(t, "somchai@example.com", u.Email)
		assert.NotEmpty(t, tok)
	})

	t.Run("รหัสผิดและอีเมลไม่มีในระบบได้ error เดียวกัน", func(t *testing.T) {
		_, _, errWrongPw := svc.Login(context.Background(), LoginInput{Email: "somchai@example.com", Password: "WrongPass1"})
		_, _, errNoUser := svc.Login(context.Background(), LoginInput{Email: "nobody@example.com", Password: "Password123"})
		assert.Same(t, ErrInvalidCredentials, errWrongPw)
		assert.Same(t, ErrInvalidCredentials, errNoUser)
	})

	t.Run("ไม่กรอกรหัส", func(t *testing.T) {
		_, _, err := svc.Login(context.Background(), LoginInput{Email: "somchai@example.com"})
		assert.Same(t, ErrInvalidCredentials, err)
	})
}

func TestMe_DeletedUserIsUnauthorized(t *testing.T) {
	_, err := newTestService(newFakeUsers()).Me(context.Background(), 999)
	testutil.RequireCode(t, err, "UNAUTHORIZED")
}
