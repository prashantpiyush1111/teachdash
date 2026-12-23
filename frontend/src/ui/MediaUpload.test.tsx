import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import i18n from '../i18n'
import * as media from '../api/media'
import type { MediaLimits } from '../api/media'
import { MediaUpload } from './MediaUpload'

vi.mock('../api/media', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/media')>()),
  getMediaLimits: vi.fn(),
}))

const LIMITS: MediaLimits = {
  image: { maxBytes: 10485760, types: ['image/jpeg', 'image/png'] },
  audio: { maxBytes: 31457280, types: ['audio/mpeg', 'audio/mp4'] },
  usedBytes: 125829120,
  quotaBytes: 1073741824,
}

const getLimits = vi.mocked(media.getMediaLimits)

class FakeXhr {
  static instances: FakeXhr[] = []
  aborted = false
  status = 0
  responseText = ''
  upload = { onprogress: null as ((event: unknown) => void) | null }
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  onloadend: (() => void) | null = null
  constructor() {
    FakeXhr.instances.push(this)
  }
  open() {}
  setRequestHeader() {}
  getResponseHeader() {
    return null
  }
  send() {}
  abort() {
    this.aborted = true
  }
  answer(status: number, text: string) {
    this.status = status
    this.responseText = text
    this.onload?.()
    this.onloadend?.()
  }
}

beforeEach(async () => {
  FakeXhr.instances = []
  vi.stubGlobal('XMLHttpRequest', FakeXhr)
  getLimits.mockReset()
  await i18n.changeLanguage('en')
})

afterEach(async () => {
  cleanup()
  vi.unstubAllGlobals()
  await i18n.changeLanguage('en')
})

function show(
  kind: 'image' | 'audio',
  endpoint: 'teacher' | 'student' = 'teacher',
  label?: string,
) {
  return render(
    <MediaUpload
      kind={kind}
      endpoint={endpoint}
      label={label}
      onUploaded={() => {}}
    />,
  )
}

test('[web-media/R1-S9] The formats and the size limit are shown as text', async () => {
  // given the teacher control and a limits request that has not answered yet
  let answer: (limits: MediaLimits) => void = () => {}
  getLimits.mockReturnValue(new Promise((resolve) => (answer = resolve)))
  const image = show('image')
  // when it is shown while the limits load
  // then the text names the formats only
  expect(screen.getByText('JPEG, PNG, WebP or GIF.')).toBeTruthy()
  // when the limits answer
  await act(async () => answer(LIMITS))
  // then the size shows
  expect(screen.getByText('JPEG, PNG, WebP or GIF, up to 10 MB.')).toBeTruthy()
  image.unmount()
  getLimits.mockResolvedValue(LIMITS)
  show('audio')
  expect(await screen.findByText('MP3 or M4A, up to 30 MB.')).toBeTruthy()
  cleanup()

  // and a failed request leaves the formats only
  getLimits.mockRejectedValue(new Error('down'))
  show('image')
  await act(async () => {})
  expect(screen.getByText('JPEG, PNG, WebP or GIF.')).toBeTruthy()
  expect(screen.queryByText(/Library/)).toBeNull()
  cleanup()

  // and the student endpoint sends no request and has its own lists
  getLimits.mockClear()
  show('image', 'student')
  expect(screen.getByText('JPEG, PNG or WebP.')).toBeTruthy()
  cleanup()
  show('audio', 'student')
  expect(screen.getByText('WebM or MP4.')).toBeTruthy()
  expect(getLimits).not.toHaveBeenCalled()
  cleanup()

  // and in Russian the size follows a no-break space
  await i18n.changeLanguage('ru')
  getLimits.mockResolvedValue(LIMITS)
  show('image')
  expect(
    await screen.findByText('JPEG, PNG, WebP или GIF, до 10\u00a0МБ.', {
      normalizer: (text) => text,
    }),
  ).toBeTruthy()
})

test('[web-media/R1-S10] The control has a visible label and one group name', async () => {
  getLimits.mockRejectedValue(new Error('down'))
  // given each kind with no label option
  show('image')
  // then it is a group named by its visible label
  expect(screen.getByRole('group', { name: 'Image file' })).toBeTruthy()
  expect(screen.getByText('Image file')).toBeTruthy()
  cleanup()
  show('audio')
  expect(screen.getByRole('group', { name: 'Audio file' })).toBeTruthy()
  cleanup()
  // and with a label option the host's label names it
  show('image', 'teacher', 'Cover picture')
  expect(screen.getByRole('group', { name: 'Cover picture' })).toBeTruthy()
  expect(screen.queryByText('Image file')).toBeNull()
  cleanup()
  // and in Russian
  await i18n.changeLanguage('ru')
  show('image')
  expect(screen.getByRole('group', { name: 'Файл изображения' })).toBeTruthy()
  cleanup()
  show('audio')
  expect(screen.getByRole('group', { name: 'Аудиофайл' })).toBeTruthy()
})

test('[web-media/R2-S13] Unmounting the control during an upload aborts it', async () => {
  getLimits.mockRejectedValue(new Error('down'))
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
  const onUploaded = vi.fn()
  const onBusyChange = vi.fn()
  // given an audio control with a held upload
  const view = render(
    <MediaUpload
      kind="audio"
      endpoint="teacher"
      onUploaded={onUploaded}
      onBusyChange={onBusyChange}
    />,
  )
  const input = view.container.querySelector('input[type="file"]')!
  fireEvent.change(input, {
    target: { files: [new File(['abc'], 'clip.mp3', { type: 'audio/mpeg' })] },
  })
  expect(onBusyChange).toHaveBeenCalledWith(true)
  await act(async () => {})
  const xhr = FakeXhr.instances[0]
  // when the host unmounts it and the held request would end
  view.unmount()
  expect(xhr.aborted).toBe(true)
  await act(async () => {
    xhr.answer(
      201,
      '{"id":"m1","kind":"audio","contentType":"audio/mpeg","sizeBytes":3}',
    )
  })
  // then neither callback is called afterwards and nothing is logged
  expect(onUploaded).not.toHaveBeenCalled()
  expect(onBusyChange).toHaveBeenCalledTimes(1)
  expect(errors).not.toHaveBeenCalled()
  errors.mockRestore()
})
