package auth

import (
	"context"
	"errors"
	"net/http"
	"net/mail"
	"strings"
	"unicode/utf8"

	"event-ticket-booking/backend/internal/httpx"
)

var (
	ErrEmailTaken         = httpx.NewError(http.StatusConflict, "EMAIL_TAKEN", "อีเมลนี้ถูกใช้แล้ว")
	ErrInvalidCredentials = httpx.NewError(http.StatusUnauthorized, "INVALID_CREDENTIALS", "อีเมลหรือรหัสผ่านไม่ถูกต้อง")
)

type UserRepository interface {
	Create(ctx context.Context, in RegisterInput, passwordHash string) (userRecord, error)
	FindByEmail(ctx context.Context, email string) (userRecord, error)
	FindByID(ctx context.Context, id int64) (userRecord, error)
}

type Service struct {
	users  UserRepository
	tokens *TokenManager
}

func NewService(users UserRepository, tokens *TokenManager) *Service {
	return &Service{users: users, tokens: tokens}
}

func normalizeEmail(email string) string {
	return strings.ToLower(strings.TrimSpace(email))
}

func validEmail(email string) bool {
	addr, err := mail.ParseAddress(email)
	// addr.Address == email: ไม่รับรูปแบบ "Name <a@b.com>" ที่ ParseAddress ยอมรับ
	return err == nil && addr.Address == email && len(email) <= 254
}

// Register and return user and pass login login auto.
func (s *Service) Register(ctx context.Context, in RegisterInput) (User, string, error) {
	in.FirstName = strings.TrimSpace(in.FirstName)
	in.LastName = strings.TrimSpace(in.LastName)
	in.Email = normalizeEmail(in.Email)

	// validate logic backend same frontend logic
	fe := httpx.FieldErrors{}
	fe.Check(in.FirstName != "" && utf8.RuneCountInString(in.FirstName) <= 100, "firstName", "กรุณากรอกชื่อ (ไม่เกิน 100 ตัวอักษร)")
	fe.Check(in.LastName != "" && utf8.RuneCountInString(in.LastName) <= 100, "lastName", "กรุณากรอกนามสกุล (ไม่เกิน 100 ตัวอักษร)")
	fe.Check(validEmail(in.Email), "email", "รูปแบบอีเมลไม่ถูกต้อง")
	fe.Check(utf8.RuneCountInString(in.Password) >= 8, "password", "รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร")
	fe.Check(len(in.Password) <= 72, "password", "รหัสผ่านยาวเกินไป (สูงสุด 72 ไบต์)")
	if err := fe.Err(); err != nil {
		return User{}, "", err
	}

	hash, err := HashPassword(in.Password)
	if err != nil {
		return User{}, "", err
	}

	rec, err := s.users.Create(ctx, in, hash)
	if errors.Is(err, errEmailExists) {
		return User{}, "", ErrEmailTaken
	}
	if err != nil {
		return User{}, "", err
	}
	return s.issue(rec.User)
}

func (s *Service) Login(ctx context.Context, in LoginInput) (User, string, error) {
	email := normalizeEmail(in.Email)
	if email == "" || in.Password == "" || len(in.Password) > 72 {
		return User{}, "", ErrInvalidCredentials
	}

	rec, err := s.users.FindByEmail(ctx, email)
	if errors.Is(err, errUserNotFound) {
		CheckPassword(dummyHash, in.Password)
		return User{}, "", ErrInvalidCredentials
	}
	if err != nil {
		return User{}, "", err
	}
	if !CheckPassword(rec.PasswordHash, in.Password) {
		return User{}, "", ErrInvalidCredentials
	}
	return s.issue(rec.User)
}

func (s *Service) Me(ctx context.Context, userID int64) (User, error) {
	rec, err := s.users.FindByID(ctx, userID)
	if errors.Is(err, errUserNotFound) { // check is empty user
		return User{}, httpx.ErrUnauthorized
	}
	return rec.User, err
}

func (s *Service) issue(u User) (User, string, error) {
	token, err := s.tokens.Issue(u.ID, u.Role)
	if err != nil {
		return User{}, "", err
	}
	return u, token, nil
}
