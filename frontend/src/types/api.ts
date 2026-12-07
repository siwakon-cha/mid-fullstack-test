export type Role = "admin" | "user"

export interface User {
    id: number
    firstName: string
    lastName: string
    email: string
    role: Role
}

export interface Event {
    id: number
    name: string
    description: string
    totalSeats: number
    availableSeats: number
    startsAt: string
    endsAt: string
    location: string
    createdAt: string
    updatedAt: string
}

export type BookingStatus = "active" | "cancelled"

export interface Booking {
    id: number
    quantity: number // 1 - 4 
    status: BookingStatus
    cancelledAt: string | null
    event: {
        id: number
        name: string
        startsAt: string
        location: string
    }
    createdAt: string
}

export interface Pagination<T> {
    items: T[]
    nextCursor: string | null
}


export interface ApiError {
    error: {
        code: string
        message: string
        details?: Record<string, string>
    }
}

export interface LoginRequest {
    email: string
    password: string
}

export interface RegisterRequest {
    firstName: string
    lastName: string
    email: string
    password: string
}

export interface CreateBookingRequest {
    quantity: number // 1 - 4 
}

export interface CreateEventRequest {
    name: string
    description: string
    location: string
    startsAt: string
    endsAt: string
    totalSeats: number
}

export type UpdateEventRequest = CreateEventRequest

export interface EventListParams {
    q?: string
    cursor?: string
    limit?: number
}