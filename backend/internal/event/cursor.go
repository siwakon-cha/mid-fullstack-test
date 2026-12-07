package event

import (
	"encoding/base64"
	"errors"
	"strconv"
	"strings"
	"time"
)

// cursor = last row of event two condition StartAt and ID for check
type cursor struct {
	StartsAt time.Time
	ID       int64
}

// encode data.
func (c cursor) encode() string {
	raw := c.StartsAt.UTC().Format(time.RFC3339Nano) + "|" + strconv.FormatInt(c.ID, 10)
	return base64.RawURLEncoding.EncodeToString([]byte(raw)) // URL-safe ใส่ใน ?cursor= ได้เลย
}

var errBadCursor = errors.New("bad cursor")

func decodeCursor(s string) (cursor, error) {
	raw, err := base64.RawURLEncoding.DecodeString(s)
	if err != nil {
		return cursor{}, errBadCursor
	}
	ts, idStr, ok := strings.Cut(string(raw), "|")
	if !ok {
		return cursor{}, errBadCursor
	}
	startsAt, err := time.Parse(time.RFC3339Nano, ts)
	if err != nil {
		return cursor{}, errBadCursor
	}
	id, err := strconv.ParseInt(idStr, 10, 64)
	if err != nil || id <= 0 {
		return cursor{}, errBadCursor
	}
	return cursor{StartsAt: startsAt, ID: id}, nil
}
