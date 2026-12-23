import i18n from '../i18n'
import {
  ApiError,
  apiRequest,
  callSessionHandlers,
  currentSessionEpoch,
  parseProblemResponse,
  readCookie,
} from './client'
import { ACCEPT } from './headers'

export type UploadedMedia = {
  id: string
  kind: string
  contentType: string
  sizeBytes: number
}

export type MediaLimits = {
  image: { maxBytes: number; types: string[] }
  audio: { maxBytes: number; types: string[] }
  usedBytes: number
  quotaBytes: number
}

export async function getMediaLimits(
  signal?: AbortSignal,
): Promise<MediaLimits> {
  const response = await apiRequest('teacher/media/limits', { signal })
  return (await response.json()) as MediaLimits
}

function abortError(signal: AbortSignal): unknown {
  const reason: unknown = signal.reason
  return reason ?? new DOMException('The upload was aborted.', 'AbortError')
}

function networkError(cause?: unknown): ApiError {
  return new ApiError({ message: i18n.t('errors.generic'), cause })
}

function toUploaded(text: string): UploadedMedia {
  const body = JSON.parse(text) as Record<string, unknown>
  return {
    id: body.id as string,
    kind: body.kind as string,
    contentType: body.contentType as string,
    sizeBytes: body.sizeBytes as number,
  }
}

// Sends one file as multipart part `file`. XHR, because `fetch` reports no upload progress.
// Rejects with the abort reason (not an `ApiError`) on abort, and with the shared `ApiError`
// otherwise; no status means the network failed.
export function uploadMedia(
  endpoint: string,
  file: Blob,
  options: {
    onProgress?: (loaded: number, total: number) => void
    signal?: AbortSignal
  } = {},
): Promise<UploadedMedia> {
  const { onProgress, signal } = options
  return new Promise<UploadedMedia>((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError(signal))
      return
    }
    const epoch = currentSessionEpoch()
    const { pathname, search } = window.location
    const xhr = new XMLHttpRequest()
    let settled = false
    const onAbort = () => {
      if (settled) {
        return
      }
      settled = true
      xhr.abort()
      reject(abortError(signal as AbortSignal))
    }
    const finish = (action: () => void) => {
      if (settled) {
        return
      }
      settled = true
      signal?.removeEventListener('abort', onAbort)
      action()
    }

    xhr.open('POST', endpoint)
    xhr.setRequestHeader('Accept', ACCEPT)
    const token = readCookie('XSRF-TOKEN')
    if (token) {
      xhr.setRequestHeader('X-XSRF-TOKEN', token)
    }
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress?.(event.loaded, event.total)
      }
    }
    xhr.onerror = () => finish(() => reject(networkError()))
    xhr.onloadend = () => {
      if (xhr.status === 0) {
        finish(() => reject(networkError()))
      }
    }
    xhr.onload = () => {
      if (settled || xhr.status === 0) {
        return
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const uploaded = toUploaded(xhr.responseText)
          finish(() => resolve(uploaded))
        } catch (cause) {
          finish(() => reject(networkError(cause)))
        }
        return
      }
      settled = true
      signal?.removeEventListener('abort', onAbort)
      const error = parseProblemResponse(
        xhr.status,
        xhr.getResponseHeader('Content-Type'),
        xhr.responseText,
      )
      callSessionHandlers(error, epoch, { pathname, search }).then(
        () => reject(error),
        () => reject(error),
      )
    }
    signal?.addEventListener('abort', onAbort, { once: true })

    const body = new FormData()
    body.append('file', file, file instanceof File ? file.name : 'upload')
    xhr.send(body)
  })
}
