# ───── Stage 1: build ─────
FROM golang:1.27-alpine AS build
WORKDIR /src

# copy go.mod and download dependency
# if dependency not change Docker will use cache
COPY go.mod go.sum* ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/server ./cmd/api

# ───── Stage 2: runtime ─────
# distroless: not have shell and not package manager it have is a must binary
FROM gcr.io/distroless/static-debian12:nonroot
WORKDIR /app
COPY --from=build /out/server /app/server
USER nonroot:nonroot
EXPOSE 8080
ENTRYPOINT ["/app/server"]