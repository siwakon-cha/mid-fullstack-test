package config

import (
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

const goodSecret = "0123456789abcdef0123456789abcdef"

func TestLoad_Defaults(t *testing.T) {
	t.Setenv("DATABASE_URL", "postgres://x")
	t.Setenv("JWT_SECRET", goodSecret)

	cfg, err := Load()
	require.NoError(t, err)
	assert.Equal(t, "8080", cfg.Port)
	assert.Equal(t, 24*time.Hour, cfg.JWTTTL)
	assert.False(t, cfg.CookieSecure)
}

func TestLoad_RejectsInvalidConfig(t *testing.T) {
	tests := map[string]map[string]string{
		"ไม่มี DATABASE_URL":        {"DATABASE_URL": "", "JWT_SECRET": goodSecret},
		"JWT_SECRET สั้นกว่า 32":    {"DATABASE_URL": "postgres://x", "JWT_SECRET": "short"},
		"JWT_TTL ผิดรูปแบบ":         {"DATABASE_URL": "postgres://x", "JWT_SECRET": goodSecret, "JWT_TTL": "1 day"},
		"JWT_TTL ติดลบ":             {"DATABASE_URL": "postgres://x", "JWT_SECRET": goodSecret, "JWT_TTL": "-1h"},
		"COOKIE_SECURE ไม่ใช่ bool": {"DATABASE_URL": "postgres://x", "JWT_SECRET": goodSecret, "COOKIE_SECURE": "yes"},
	}
	for name, env := range tests {
		t.Run(name, func(t *testing.T) {
			for _, k := range []string{"DATABASE_URL", "JWT_SECRET", "JWT_TTL", "COOKIE_SECURE"} {
				t.Setenv(k, env[k])
			}
			_, err := Load()
			assert.Error(t, err)
		})
	}
}
