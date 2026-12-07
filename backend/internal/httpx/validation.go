package httpx

// FieldErrors push error in field from frontend and show on UI filed button
type FieldErrors map[string]string

// Check: if condition false to record this error for first error of field
func (f FieldErrors) Check(ok bool, field, message string) {
	if ok {
		return
	}
	if _, exists := f[field]; !exists {
		f[field] = message
	}
}

func (f FieldErrors) Err() error {
	if len(f) == 0 {
		return nil
	}
	return ValidationError(f)
}
