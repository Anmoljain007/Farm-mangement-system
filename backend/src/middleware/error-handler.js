import { AppError } from '../errors/app-error.js'

export function notFoundHandler(request, response, next) {
  next(new AppError(404, 'NOT_FOUND', 'The requested API resource was not found.'))
}

export function errorHandler(error, request, response, _next) {
  const status = Number.isInteger(error.status) && error.status >= 400 && error.status <= 599
    ? error.status
    : error.type === 'entity.too.large'
      ? 413
      : error.type === 'entity.parse.failed'
        ? 400
        : error.code === 11000
          ? 409
          : error.name === 'ValidationError' || error.name === 'CastError'
            ? 400
            : 500
  const known = error instanceof AppError
  const code = known ? error.code : status === 409 ? 'CONFLICT' : status === 400 ? 'INVALID_REQUEST' : status === 413 ? 'PAYLOAD_TOO_LARGE' : 'INTERNAL_ERROR'
  const message = known
    ? error.message
    : status === 409
      ? 'A record with the same unique value already exists.'
      : status === 400
        ? 'The request could not be processed.'
        : status === 413
          ? 'The request body is too large.'
          : 'An unexpected server error occurred.'

  if (status >= 500) request.log?.error({ err: error, requestId: request.id }, 'Request failed')
  else request.log?.warn({ code, requestId: request.id }, 'Request rejected')

  const payload = {
    error: {
      code,
      message,
      requestId: request.id,
      ...(known && error.details ? { details: error.details } : {}),
    },
  }
  response.status(status).json(payload)
}
