package auth

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

var (
	errUserNotFound = errors.New("user not found")
	errEmailExists  = errors.New("email already exists")
)

type Repository struct {
	pool *pgxpool.Pool
}

func NewRepository(pool *pgxpool.Pool) *Repository {
	return &Repository{pool: pool}
}

const userColumns = `id, first_name, last_name, email, role, created_at, password_hash`

func scanUser(row pgx.Row) (userRecord, error) {
	var u userRecord
	err := row.Scan(&u.ID, &u.FirstName, &u.LastName, &u.Email, &u.Role, &u.CreatedAt, &u.PasswordHash)
	if errors.Is(err, pgx.ErrNoRows) {
		return userRecord{}, errUserNotFound
	}
	return u, err
}

func (r *Repository) Create(ctx context.Context, in RegisterInput, passwordHash string) (userRecord, error) {
	// 	role default user role only cannot create admin role by api
	row := r.pool.QueryRow(ctx, `
		INSERT INTO users (first_name, last_name, email, password_hash, role)
		VALUES ($1, $2, $3, $4, 'user')
		RETURNING `+userColumns,
		in.FirstName, in.LastName, in.Email, passwordHash)
	u, err := scanUser(row)

	var pgErr *pgconn.PgError
	// error code 23505 is data duplicate
	if errors.As(err, &pgErr) && pgErr.Code == "23505" && pgErr.ConstraintName == "users_email_lower_key" {
		return userRecord{}, errEmailExists
	}
	return u, err
}

func (r *Repository) FindByEmail(ctx context.Context, email string) (userRecord, error) {
	return scanUser(r.pool.QueryRow(ctx,
		`SELECT `+userColumns+` FROM users WHERE lower(email) = lower($1)`, email))
}

func (r *Repository) FindByID(ctx context.Context, id int64) (userRecord, error) {
	return scanUser(r.pool.QueryRow(ctx,
		`SELECT `+userColumns+` FROM users WHERE id = $1`, id))
}
